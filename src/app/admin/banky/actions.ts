"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { DOC_TYPES } from "@/lib/documents/types";
import { requireSession } from "@/server/auth/session";
import { saveProvider } from "@/server/services/providers";

export type ProviderState = { ok?: string; error?: string; fieldErrors?: Record<string, string> };

const optNum = (min = 0, max = 1e10) =>
  z
    .string()
    .transform((s) => s.replace(/\s/g, "").replace(",", "."))
    .refine(
      (s) => s === "" || (Number.isFinite(Number(s)) && Number(s) >= min && Number(s) <= max),
      `Zadejte číslo ${min}–${max}.`,
    )
    .transform((s) => (s === "" ? null : Number(s)));

/** Jeden bod na řádek, nejvýš 6 bodů po 120 znacích. */
const lines = z
  .string()
  .transform((s) =>
    s
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean),
  )
  .pipe(z.array(z.string().max(120, "Bod může mít nejvýš 120 znaků.")).max(6, "Nejvýš 6 bodů."));

const schema = z
  .object({
    id: z.union([z.literal("").transform(() => null), z.string().uuid()]),
    name: z.string().trim().min(2, "Zadejte název.").max(120),
    kind: z.enum(["banka", "leasing", "faktoring", "nebankovni"]),
    active: z.boolean(),
    products: z.array(z.string().max(40)).max(10),
    purposes: z.array(z.string().max(30)).max(10),
    min_amount: optNum(),
    max_amount: optNum(),
    max_term_months: optNum(1, 480),
    min_history_months: optNum(0, 600),
    min_score: optNum(0, 100),
    allows_osvc: z.boolean(),
    required_docs: z.array(z.enum(DOC_TYPES)).max(10),
    notes: z
      .string()
      .trim()
      .max(4000)
      .transform((s) => s || null),
    public_visible: z.boolean(),
    rate_from: optNum(0, 50),
    rate_to: optNum(0, 50),
    rates_updated_on: z.union([
      z.literal("").transform(() => null),
      z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Zadejte datum."),
    ]),
    processing_days: optNum(1, 365),
    public_summary: z
      .string()
      .trim()
      .max(600, "Nejvýš 600 znaků.")
      .transform((s) => s || null),
    pros: lines,
    cons: lines,
  })
  .refine((v) => v.min_amount === null || v.max_amount === null || v.min_amount <= v.max_amount, {
    path: ["max_amount"],
    message: "Maximum musí být větší než minimum.",
  })
  .refine((v) => v.rate_from === null || v.rate_to === null || v.rate_from <= v.rate_to, {
    path: ["rate_to"],
    message: "Horní sazba musí být vyšší než dolní.",
  });

export async function saveProviderAction(_: ProviderState, f: FormData): Promise<ProviderState> {
  const session = await requireSession({ roles: ["admin"] });
  const parsed = schema.safeParse({
    id: String(f.get("id") ?? ""),
    name: String(f.get("name") ?? ""),
    kind: f.get("kind"),
    active: f.get("active") === "on",
    products: f.getAll("products").map(String),
    purposes: f.getAll("purposes").map(String),
    min_amount: String(f.get("min_amount") ?? ""),
    max_amount: String(f.get("max_amount") ?? ""),
    max_term_months: String(f.get("max_term_months") ?? ""),
    min_history_months: String(f.get("min_history_months") ?? ""),
    min_score: String(f.get("min_score") ?? ""),
    allows_osvc: f.get("allows_osvc") === "on",
    required_docs: f.getAll("required_docs").map(String),
    notes: String(f.get("notes") ?? ""),
    public_visible: f.get("public_visible") === "on",
    rate_from: String(f.get("rate_from") ?? ""),
    rate_to: String(f.get("rate_to") ?? ""),
    rates_updated_on: String(f.get("rates_updated_on") ?? ""),
    processing_days: String(f.get("processing_days") ?? ""),
    public_summary: String(f.get("public_summary") ?? ""),
    pros: String(f.get("pros") ?? ""),
    cons: String(f.get("cons") ?? ""),
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    return { fieldErrors };
  }
  try {
    await saveProvider(session, {
      ...parsed.data,
      min_score: parsed.data.min_score === null ? null : Math.round(parsed.data.min_score),
      processing_days:
        parsed.data.processing_days === null ? null : Math.round(parsed.data.processing_days),
    });
  } catch {
    return { error: "Uložení se nepovedlo (název musí být jedinečný)." };
  }
  revalidatePath("/admin/banky");
  revalidatePath("/banky");
  return { ok: `Uloženo: ${parsed.data.name}.` };
}
