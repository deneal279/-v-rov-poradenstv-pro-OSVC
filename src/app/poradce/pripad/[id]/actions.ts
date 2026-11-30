"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { requireSession } from "@/server/auth/session";
import {
  addNote,
  addTask,
  AdvisorError,
  decideConsumerPurpose,
  saveDeal,
  setTaskDone,
  transitionCase,
} from "@/server/services/advisor";
import { processNotificationEmails } from "@/server/services/notifications";

export type Result = { ok: true; message?: string } | { ok: false; error: string };
const uuid = z.string().uuid();

async function run(caseId: string, fn: () => Promise<string | void>): Promise<Result> {
  try {
    const message = await fn();
    revalidatePath(`/poradce/pripad/${caseId}`);
    revalidatePath("/poradce");
    return { ok: true, ...(message ? { message } : {}) };
  } catch (error) {
    if (error instanceof AdvisorError) return { ok: false, error: error.message };
    if (error instanceof z.ZodError)
      return { ok: false, error: error.issues[0]?.message ?? "Neplatný vstup." };
    throw error;
  }
}

export async function transitionAction(caseId: string, to: string, reason: string) {
  const session = await requireSession({ roles: ["poradce", "admin"] });
  return run(caseId, async () => {
    await transitionCase(
      session,
      uuid.parse(caseId),
      z.string().max(30).parse(to),
      reason.trim() ? z.string().max(1000).parse(reason.trim()) : null,
    );
    after(() => processNotificationEmails().catch(() => undefined));
    return "Stav změněn. Klient dostane e-mail.";
  });
}

export async function addNoteAction(caseId: string, body: string) {
  const session = await requireSession({ roles: ["poradce", "admin"] });
  return run(caseId, async () => {
    await addNote(
      session,
      uuid.parse(caseId),
      z.string().trim().min(1, "Napište poznámku.").max(4000).parse(body),
    );
    return "Poznámka uložena.";
  });
}

export async function addTaskAction(caseId: string, title: string, dueOn: string) {
  const session = await requireSession({ roles: ["poradce", "admin"] });
  return run(caseId, async () => {
    await addTask(
      session,
      uuid.parse(caseId),
      z.string().trim().min(2, "Napište, co je potřeba udělat.").max(300).parse(title),
      dueOn
        ? z
            .string()
            .regex(/^\d{4}-\d{2}-\d{2}$/, "Neplatné datum.")
            .parse(dueOn)
        : null,
    );
    return "Úkol přidán.";
  });
}

export async function toggleTaskAction(caseId: string, taskId: string, done: boolean) {
  const session = await requireSession({ roles: ["poradce", "admin"] });
  return run(caseId, () => setTaskDone(session, uuid.parse(taskId), done));
}

const dealSchema = z.object({
  providerId: z.string().uuid().nullable(),
  product: z.string().max(60).nullable(),
  amount: z.number().positive("Částka musí být kladná.").max(1e10).nullable(),
  termMonths: z.number().int().min(1).max(480).nullable(),
  drawnOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
  commissionAmount: z.number().min(0).max(1e9).nullable(),
  commissionNote: z.string().max(1000).nullable(),
});

export async function saveDealAction(caseId: string, input: z.input<typeof dealSchema>) {
  const session = await requireSession({ roles: ["poradce", "admin"] });
  return run(caseId, async () => {
    await saveDeal(session, uuid.parse(caseId), dealSchema.parse(input));
    return "Obchod uložen.";
  });
}

export async function consumerDecisionAction(caseId: string, decision: string, reason: string) {
  const session = await requireSession({ roles: ["poradce"] });
  return run(caseId, async () => {
    const d = z
      .enum(["podnikatelsky", "spotrebitelsky"], { message: "Vyberte rozhodnutí." })
      .parse(decision);
    await decideConsumerPurpose(
      session,
      uuid.parse(caseId),
      d,
      z.string().trim().min(10, "Zdůvodnění musí mít aspoň 10 znaků.").max(2000).parse(reason),
    );
    after(() => processNotificationEmails().catch(() => undefined));
    return d === "podnikatelsky"
      ? "Rozhodnuto: podnikatelský účel – klient pokračuje."
      : "Rozhodnuto: spotřebitelský účel – případ uzavřen.";
  });
}
