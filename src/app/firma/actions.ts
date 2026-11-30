"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isValidIco } from "@/lib/ico";
import { requestMeta } from "@/server/auth/request";
import { requireSession } from "@/server/auth/session";
import { lookupCompany, type RegistryCompany } from "@/server/registries/ares";
import { CONSENT_TYPES, recordConsent } from "@/server/services/consents";
import { createCompanyAndCase } from "@/server/services/firm";
import { requestErasure } from "@/server/services/my-data";

/* ---------------------------------- IČO ---------------------------------- */

export type LookupState = { ico?: string; company?: RegistryCompany; error?: string };

export async function lookupIcoAction(_: LookupState, formData: FormData): Promise<LookupState> {
  await requireSession({ roles: ["firma"] });
  const ico = String(formData.get("ico") ?? "").replace(/\D/g, "");
  if (!isValidIco(ico))
    return {
      ico,
      error:
        ico.length === 8
          ? "Tohle IČO neexistuje. Zkontrolujte prosím překlep."
          : "IČO má 8 číslic.",
    };
  try {
    const company = await lookupCompany(ico);
    if (!company) return { ico, error: "Firmu s tímto IČO jsme v registru nenašli." };
    return { ico, company };
  } catch {
    return { ico, error: "Registr ARES teď neodpovídá. Zkuste to prosím za chvíli." };
  }
}

const confirmSchema = z.object({
  ico: z
    .string()
    .regex(/^\d{8}$/)
    .refine(isValidIco),
  authority: z.literal("on", { error: "Potvrďte prosím, že můžete za firmu jednat." }),
  calculatorInput: z.string().max(2000).optional(),
});

export type ConfirmState = { error?: string };

export async function confirmCompanyAction(
  _: ConfirmState,
  formData: FormData,
): Promise<ConfirmState> {
  const session = await requireSession({ roles: ["firma"] });
  const parsed = confirmSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  // Údaje z registru načteme znovu na serveru – klientovi nevěříme.
  const company = await lookupCompany(parsed.data.ico);
  if (!company) return { error: "Firmu se nepodařilo ověřit v registru." };
  let calculatorInput: unknown = null;
  try {
    calculatorInput = parsed.data.calculatorInput ? JSON.parse(parsed.data.calculatorInput) : null;
  } catch {
    calculatorInput = null;
  }
  await createCompanyAndCase(session, company, calculatorInput);
  redirect("/firma/pruvodce/ucel");
}

/* ------------------------------- Moje data -------------------------------- */

const consentSchema = z.object({ type: z.enum(CONSENT_TYPES), granted: z.enum(["true", "false"]) });

export async function setConsentAction(formData: FormData) {
  const session = await requireSession({ roles: ["firma"] });
  const parsed = consentSchema.parse(Object.fromEntries(formData));
  const meta = await requestMeta();
  const granted = parsed.granted === "true";
  await recordConsent(session, {
    type: parsed.type,
    granted,
    ip: meta.ip,
    userAgent: meta.userAgent,
    source: "moje_data",
  });
  if (parsed.type === "zpracovani_udaju" && !granted) {
    await requestErasure(session, "Odvolán souhlas se zpracováním osobních údajů.");
  }
  revalidatePath("/firma/nastaveni/moje-data");
}

export type ErasureState = { done?: boolean; error?: string };

export async function requestErasureAction(
  _: ErasureState,
  formData: FormData,
): Promise<ErasureState> {
  const session = await requireSession({ roles: ["firma"] });
  const note =
    z
      .string()
      .trim()
      .max(2000)
      .parse(String(formData.get("note") ?? "")) || null;
  if (formData.get("confirm") !== "on")
    return { error: "Potvrďte prosím, že rozumíte následkům výmazu." };
  await requestErasure(session, note);
  revalidatePath("/firma/nastaveni/moje-data");
  return { done: true };
}
