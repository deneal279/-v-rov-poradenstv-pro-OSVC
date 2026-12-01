"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession } from "@/server/auth/session";
import { publishRules, RulesError, saveRulesDraft } from "@/server/services/rules";

export type DraftState = { ok?: string; error?: string; json?: string };

export async function saveDraftAction(_: DraftState, formData: FormData): Promise<DraftState> {
  const session = await requireSession({ roles: ["admin"] });
  const json = String(formData.get("config") ?? "");
  // Validace: velikost zde, obsah schématem analysisConfigSchema ve službě saveRulesDraft.
  if (json.length > 200_000) return { error: "Pravidla jsou příliš dlouhá.", json: "" };
  const note = String(formData.get("note") ?? "").trim();
  try {
    const version = await saveRulesDraft(session, json, note || null);
    revalidatePath("/admin/pravidla");
    return {
      ok: `Koncept verze ${version} uložen. Zkontrolujte dopad na vzorové firmy a publikujte.`,
    };
  } catch (error) {
    if (error instanceof RulesError) return { error: error.message, json };
    throw error;
  }
}

export async function publishAction(formData: FormData) {
  const session = await requireSession({ roles: ["admin"] });
  await publishRules(session, z.string().uuid().parse(formData.get("id")));
  revalidatePath("/admin/pravidla");
}
