import "server-only";
import { getDb } from "../db";

/** Strop AI na případ za 24 h. Po překročení: ruční zadání / šablona místo AI. [DOPLNIT finální hodnoty] */
export const AI_LIMITS = {
  callsPerCaseDay: Number(process.env.AI_MAX_CALLS_PER_CASE_DAY ?? 80),
  usdPerCaseDay: Number(process.env.AI_MAX_USD_PER_CASE_DAY ?? 5),
};

export async function aiBudgetOk(caseId: string) {
  const db = await getDb();
  const [row] = await db.asSystem((sql) =>
    sql.query<{ calls: number; cost: string }>(
      "select calls, cost from private.ai_usage_last_day($1)",
      [caseId],
    ),
  );
  return (
    (row?.calls ?? 0) < AI_LIMITS.callsPerCaseDay &&
    Number(row?.cost ?? 0) < AI_LIMITS.usdPerCaseDay
  );
}

export const AI_BUDGET_MESSAGE =
  "Automatické čtení je pro dnešek vyčerpané (ochrana proti zneužití). Zadejte prosím hodnoty ručně, nebo to zkuste zítra.";
