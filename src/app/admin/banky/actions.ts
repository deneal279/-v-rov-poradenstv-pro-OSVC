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
  })
  .refine((v) => v.min_amount === null || v.max_amount === null || v.min_amount <= v.max_amount, {
    path: ["max_amount"],
    message: "Maximum musí být větší než minimum.",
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
    });
  } catch {
    return { error: "Uložení se nepovedlo (název musí být jedinečný)." };
  }
  revalidatePath("/admin/banky");
  return { ok: `Uloženo: ${parsed.data.name}.` };
}
