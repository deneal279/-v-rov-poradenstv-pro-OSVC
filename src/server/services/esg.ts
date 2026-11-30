import "server-only";
import {
  ESG_QUESTIONS,
  ESG_VERSION,
  esgPrefill,
  esgProgress,
  validateAnswer,
  type EsgAnswers,
} from "@/lib/esg/questions";
import { dbClaims, type Session } from "../auth/session";
import { getDb } from "../db";

export class EsgError extends Error {}

/** Založí dotazník s předvyplněním z dat (registr, účel). Předvyplněné odpovědi uživatel vidí a může změnit. */
export async function ensureEsg(
  session: Session,
  ctx: {
    caseId: string;
    nace: string[];
    insolvency: boolean | null;
    isNaturalPerson: boolean;
    purpose: string | null;
  },
) {
  const db = await getDb();
  const read = () =>
    db.asUser(dbClaims(session), (sql) =>
      sql.query<{
        answers: EsgAnswers;
        prefilled: Record<string, { value: string; source: string }>;
        completed_at: string | null;
      }>("select answers, prefilled, completed_at from public.esg_answers where case_id = $1", [
        ctx.caseId,
      ]),
    );
  const [row] = await read();
  if (row) return row;
  const prefilled = esgPrefill(ctx);
  const answers = Object.fromEntries(Object.entries(prefilled).map(([k, v]) => [k, v.value]));
  await db.asSystem((sql) =>
    sql.query(
      "insert into public.esg_answers (case_id, questionnaire_version, answers, prefilled) values ($1, $2, $3::jsonb, $4::jsonb) on conflict do nothing",
      [ctx.caseId, ESG_VERSION, JSON.stringify(answers), JSON.stringify(prefilled)],
    ),
  );
  return (await read())[0];
}

/** Uloží odpovědi (sloučí se s dosavadními). Validace každé odpovědi podle typu otázky. */
export async function saveEsgAnswers(session: Session, caseId: string, partial: EsgAnswers) {
  const errors: Record<string, string> = {};
  for (const [id, value] of Object.entries(partial)) {
    const q = ESG_QUESTIONS.find((x) => x.id === id);
    if (!q) continue;
    const e = validateAnswer(q, value);
    if (e) errors[id] = e;
  }
  if (Object.keys(errors).length) return { ok: false as const, errors };
  const db = await getDb();
  const ok = await db.asUser(dbClaims(session), async (sql) => {
    const [row] = await sql.query<{ answers: EsgAnswers }>(
      "select answers from public.esg_answers where case_id = $1",
      [caseId],
    );
    if (!row) return false;
    const clean = Object.fromEntries(
      Object.entries(partial)
        .filter(([id]) => ESG_QUESTIONS.some((q) => q.id === id))
        .map(([k, v]) => [k, v.trim()]),
    );
    const merged = { ...row.answers, ...clean };
    const complete = esgProgress(merged).complete;
    const updated = await sql.query(
      "update public.esg_answers set answers = $2::jsonb, completed_at = case when $3 then coalesce(completed_at, now()) else null end where case_id = $1 returning case_id",
      [caseId, JSON.stringify(merged), complete],
    );
    return updated.length > 0;
  });
  if (!ok) throw new EsgError("Dotazník teď nejde upravit.");
  return { ok: true as const };
}
