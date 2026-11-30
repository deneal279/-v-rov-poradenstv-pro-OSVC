import "server-only";
import { analysisConfigSchema } from "@/lib/analysis";
import { dbClaims, type Session } from "../auth/session";
import { getDb } from "../db";
import { currentRules } from "./analysis";

export type RulesRow = {
  id: string;
  version: number;
  status: "koncept" | "publikovano" | "archiv";
  config: unknown;
  note: string | null;
  created_at: string;
  published_at: string | null;
};

export class RulesError extends Error {}

/** Všechny verze pravidel (RLS: jen admin a poradce s 2FA). */
export async function listRules(session: Session) {
  await currentRules(); // zajistí, že existuje aspoň výchozí publikovaná verze
  const db = await getDb();
  return db.asUser(dbClaims(session), (sql) =>
    sql.query<RulesRow>(
      "select id, version, status, config, note, created_at, published_at from public.bank_rules order by version desc",
    ),
  );
}

/** Nový koncept. Validace schématem (součet vah, rozsahy…) ještě před uložením. */
export async function saveRulesDraft(session: Session, rawJson: string, note: string | null) {
  let data: unknown;
  try {
    data = JSON.parse(rawJson);
  } catch {
    throw new RulesError("Text není platný JSON. Zkontrolujte čárky a uvozovky.");
  }
  const parsed = analysisConfigSchema.safeParse(data);
  if (!parsed.success)
    throw new RulesError(
      parsed.error.issues
        .slice(0, 5)
        .map((i) => `${i.path.join(".") || "pravidla"}: ${i.message}`)
        .join(" · "),
    );
  const db = await getDb();
  const [row] = await db.asUser(dbClaims(session), (sql) =>
    sql.query<{ version: number }>(
      "insert into public.bank_rules (status, config, note, created_by) values ('koncept', $1::jsonb, $2, $3) returning version",
      [JSON.stringify(parsed.data), note?.slice(0, 500) || null, session.userId],
    ),
  );
  if (!row) throw new RulesError("Koncept se nepodařilo uložit.");
  return row.version;
}

/** Publikace konceptu: dosavadní verze se archivuje. Stará uložená hodnocení zůstávají beze změny. */
export async function publishRules(session: Session, id: string) {
  const db = await getDb();
  await db.asUser(dbClaims(session), async (sql) => {
    const [draft] = await sql.query<{ config: unknown }>(
      "select config from public.bank_rules where id = $1 and status = 'koncept'",
      [id],
    );
    if (!draft || !analysisConfigSchema.safeParse(draft.config).success)
      throw new RulesError("Tento koncept nejde publikovat.");
    await sql.query("update public.bank_rules set status = 'archiv' where status = 'publikovano'");
    const done = await sql.query(
      "update public.bank_rules set status = 'publikovano' where id = $1 returning id",
      [id],
    );
    if (!done.length) throw new RulesError("Publikace se nepovedla.");
  });
}
