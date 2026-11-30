"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isValidIco } from "@/lib/ico";
import { detectConsumerPurpose } from "@/lib/scoring/consumer-purpose";
import { LOAN_PURPOSES } from "@/lib/scoring/config";
import { isDemo } from "@/server/config";
import { requestMeta } from "@/server/auth/request";
import { requireSession } from "@/server/auth/session";
import { rateLimit, registryDeps } from "@/server/registries/deps";
import { lookupCompanyProfile, type CompanyProfile } from "@/server/registries/profile";
import { legalFormLabel } from "@/server/registries/legal-forms";
import { CONSENT_TYPES, recordConsent } from "@/server/services/consents";
import { createCompanyAndCase, savePurpose, type ConfirmedCompany } from "@/server/services/firm";
import { requestErasure } from "@/server/services/my-data";

/* ---------------------------------- IČO ---------------------------------- */

export type LookupState = { ico?: string; profile?: CompanyProfile; error?: string };

export async function lookupIcoAction(_: LookupState, formData: FormData): Promise<LookupState> {
  const session = await requireSession({ roles: ["firma"] });
  const ico = String(formData.get("ico") ?? "").replace(/\D/g, "");
  if (!isValidIco(ico))
    return {
      ico,
      error:
        ico.length === 8
          ? "Tohle IČO neexistuje. Zkontrolujte prosím překlep."
          : "IČO má 8 číslic.",
    };
  if (!(await rateLimit(`lookup:${session.userId}`, 30, "1 hour"))) {
    return { ico, error: "Hledali jste příliš často. Zkuste to prosím za chvíli." };
  }
  const profile = await lookupCompanyProfile(registryDeps(), ico);
  if (profile.ares.status === "not_found") {
    return { ico, error: "Firmu s tímto IČO jsme v ARES nenašli. Zkontrolujte prosím číslo." };
  }
  return { ico, profile };
}

const text = (max: number) => z.string().trim().min(1).max(max);
const overridesSchema = z
  .object({
    name: text(300),
    address: text(500),
    dic: z
      .string()
      .trim()
      .regex(/^(CZ)?\d{8,10}$/i, "DIČ má tvar CZ12345678."),
  })
  .partial();
const manualSchema = z.object({
  name: text(300),
  legalForm: z.enum(["sro", "as", "osvc", "jina"]),
  address: text(500),
});
const manualLegalForm = { sro: "112", as: "121", osvc: "101", jina: null } as const;

const confirmSchema = z.object({
  ico: z
    .string()
    .regex(/^\d{8}$/)
    .refine(isValidIco),
  authority: z.literal("on", { error: "Potvrďte prosím, že můžete za firmu jednat." }),
  overrides: z.string().max(4000).optional(),
  manual: z.string().max(4000).optional(),
  taxRegime: z
    .enum(["danova_evidence", "pausalni_vydaje", "pausalni_dan", "ucetnictvi", "nevim", ""])
    .optional(),
  calculatorInput: z.string().max(2000).optional(),
});

export type ConfirmState = { error?: string };

function parseJson(value: string | undefined) {
  try {
    return value ? JSON.parse(value) : {};
  } catch {
    return {};
  }
}

export async function confirmCompanyAction(
  _: ConfirmState,
  formData: FormData,
): Promise<ConfirmState> {
  const session = await requireSession({ roles: ["firma"] });
  const parsed = confirmSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const data = parsed.data;

  // Registr načteme znovu na serveru (z cache) – údajům z prohlížeče nevěříme.
  const profile = await lookupCompanyProfile(registryDeps(), data.ico);
  const flags = {
    insolvence:
      profile.insolvency.status === "ok" ? profile.insolvency.data.hasActiveProceeding : null,
    nespolehlivy_platce_dph:
      profile.vat.status === "ok" ? profile.vat.data.reliability === "nespolehlivy" : null,
  };

  let company: ConfirmedCompany;
  if (profile.ares.status === "ok") {
    const overrides = overridesSchema.safeParse(parseJson(data.overrides));
    if (!overrides.success) return { error: overrides.error.issues[0].message };
    const a = profile.ares.data;
    const o = overrides.data;
    company = {
      ico: a.ico,
      name: o.name ?? a.name,
      legalForm: a.legalForm,
      isNaturalPerson: a.isNaturalPerson,
      address: o.address ?? a.address.text,
      foundedOn: a.foundedOn,
      dic: o.dic ? o.dic.toUpperCase().replace(/^(\d)/, "CZ$1") : a.dic,
      nace: a.nace,
      taxRegime: a.isNaturalPerson ? data.taxRegime || "nevim" : "ucetnictvi",
      source: isDemo ? "demo" : "ares",
      profile,
      overrides: o as Record<string, string>,
      flags,
    };
  } else {
    // ARES nedostupný → ruční vyplnění.
    const manual = manualSchema.safeParse(parseJson(data.manual));
    if (!manual.success) return { error: "Vyplňte prosím název, právní formu a sídlo firmy." };
    const m = manual.data;
    const code = manualLegalForm[m.legalForm];
    company = {
      ico: data.ico,
      name: m.name,
      legalForm: code ? legalFormLabel(code) : "Jiná právní forma",
      isNaturalPerson: m.legalForm === "osvc",
      address: m.address,
      foundedOn: null,
      dic: null,
      nace: [],
      taxRegime: m.legalForm === "osvc" ? data.taxRegime || "nevim" : "ucetnictvi",
      source: "manual",
      profile,
      overrides: {},
      flags,
    };
  }

  await createCompanyAndCase(session, company, parseJson(data.calculatorInput));
  redirect("/firma/pruvodce/ucel");
}

/* --------------------------------- Účel ---------------------------------- */

const purposeSchema = z.object({
  purpose: z.enum(LOAN_PURPOSES, { error: "Vyberte prosím, na co peníze potřebujete." }),
  description: z
    .string()
    .trim()
    .min(10, "Popište účel aspoň jednou větou (min. 10 znaků).")
    .max(500, "Popis je moc dlouhý (max. 500 znaků)."),
  amount: z.coerce
    .number({ error: "Zadejte částku." })
    .int()
    .min(50_000, "Nejnižší částka je 50 000 Kč.")
    .max(100_000_000, "Tak vysokou částku kalkulačka neřeší – probere ji s vámi poradce."),
});

export type PurposeState = {
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
};

export async function savePurposeAction(
  _: PurposeState,
  formData: FormData,
): Promise<PurposeState> {
  const session = await requireSession({ roles: ["firma"] });
  const raw = Object.fromEntries(formData) as Record<string, string>;
  const values = {
    purpose: raw.purpose ?? "",
    description: raw.description ?? "",
    amount: raw.amount ?? "",
  };
  const parsed = purposeSchema.safeParse({
    ...raw,
    amount: String(raw.amount ?? "").replace(/\D/g, "") || undefined,
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { fieldErrors, values };
  }
  const consumer = detectConsumerPurpose({
    purpose: parsed.data.purpose,
    description: parsed.data.description,
  });
  await savePurpose(session, { ...parsed.data, consumer });
  revalidatePath("/firma");
  redirect(consumer.flagged ? "/firma/pruvodce/posouzeni" : "/firma/pruvodce/dokumenty");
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
