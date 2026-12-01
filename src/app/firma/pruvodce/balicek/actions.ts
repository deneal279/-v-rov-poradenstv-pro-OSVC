"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import type { EsgAnswers } from "@/lib/esg/questions";
import { requireSession } from "@/server/auth/session";
import { allow, TOO_MANY } from "@/server/security/limits";
import { activeFirmCase } from "@/server/services/documents";
import { EsgError, saveEsgAnswers } from "@/server/services/esg";
import { processNotificationEmails } from "@/server/services/notifications";
import { generatePackage, handOver, PackageError, saveTexts } from "@/server/services/package";

export type TextsState = { error?: string; fieldErrors?: Record<string, string>; saved?: boolean };

const textsSchema = z.object({
  companySummary: z
    .string()
    .trim()
    .min(40, "Napište aspoň dvě věty o firmě.")
    .max(3000, "Nejvýš 3 000 znaků."),
  purposeText: z
    .string()
    .trim()
    .min(40, "Napište aspoň dvě věty o účelu.")
    .max(3000, "Nejvýš 3 000 znaků."),
  intent: z.enum(["ulozit", "generovat"]),
});

export async function saveTextsAction(_: TextsState, formData: FormData): Promise<TextsState> {
  const session = await requireSession({ roles: ["firma"] });
  const parsed = textsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    return { fieldErrors };
  }
  const state = await activeFirmCase(session);
  try {
    await saveTexts(session, state.activeCase.id, parsed.data);
    if (parsed.data.intent === "generovat") {
      if (!(await allow("package_user", session.userId))) return { error: TOO_MANY };
      await generatePackage(session);
    }
  } catch (error) {
    if (error instanceof PackageError) return { error: error.message };
    throw error;
  }
  revalidatePath("/firma/pruvodce/balicek", "layout");
  if (parsed.data.intent === "generovat") redirect("/firma/pruvodce/balicek?nova=1");
  return { saved: true };
}

export async function saveEsgAction(answers: EsgAnswers) {
  const session = await requireSession({ roles: ["firma"] });
  const state = await activeFirmCase(session);
  try {
    const result = await saveEsgAnswers(
      session,
      state.activeCase.id,
      z.record(z.string(), z.string().max(1000)).parse(answers),
    );
    revalidatePath("/firma/pruvodce/balicek", "layout");
    return result;
  } catch (error) {
    if (error instanceof EsgError) return { ok: false as const, errors: { _: error.message } };
    throw error;
  }
}

export type HandoverState = { error?: string };

export async function handoverAction(_: HandoverState, formData: FormData): Promise<HandoverState> {
  const session = await requireSession({ roles: ["firma"] });
  try {
    await handOver(session, formData.get("souhlas") === "ano");
  } catch (error) {
    if (error instanceof PackageError) return { error: error.message };
    throw error;
  }
  after(() => processNotificationEmails().catch(() => undefined));
  revalidatePath("/firma", "layout");
  redirect("/firma/pripad?predano=1");
}
