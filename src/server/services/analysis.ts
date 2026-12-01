import "server-only";
import { createHash } from "node:crypto";
import {
  analysisConfigSchema,
  analyze,
  ANALYSIS_ENGINE_VERSION,
  buildAnalysisInput,
  checkExplanation,
  DEFAULT_ANALYSIS_CONFIG,
  explanationFacts,
  templateExplanation,
  type AnalysisConfig,
  type AnalysisInput,
  type AnalysisResult,
  type ConfirmedRow,
} from "@/lib/analysis";
import { dbClaims, type Session } from "../auth/session";
import { getDb, type Sql } from "../db";
import { costUsd } from "../extraction/pricing";
import { aiBudgetOk } from "../security/ai-budget";
import { recordFunnel } from "../telemetry/funnel";
import { activeFirmCase } from "./documents";

export type Rules = { id: string; version: number; config: AnalysisConfig };

/** Publikovaná pravidla; když žádná nejsou, založí se z výchozích hodnot (verze 1). */
export async function currentRules(): Promise<Rules> {
  const db = await getDb();
  return db.asSystem(async (sql) => {
    let [row] = await sql.query<{ id: string; version: number; config: unknown }>(
      "select id, version, config from public.bank_rules where status = 'publikovano'",
    );
    if (!row) {
      [row] = await sql.query<{ id: string; version: number; config: unknown }>(
        `insert into public.bank_rules (status, config, note) values ('koncept', $1::jsonb, 'Výchozí pravidla [DOPLNIT s garantem]')
         returning id, version, config`,
        [JSON.stringify(DEFAULT_ANALYSIS_CONFIG)],
      );
      await sql.query("update public.bank_rules set status = 'publikovano' where id = $1", [
        row.id,
      ]);
    }
    const parsed = analysisConfigSchema.safeParse(row.config);
    if (!parsed.success) throw new Error(`Publikovaná pravidla v${row.version} jsou neplatná`);
    return { id: row.id, version: row.version, config: parsed.data };
  });
}

export type StoredAnalysis = {
  id: string;
  created_at: string;
  rules_version: number | null;
  input: AnalysisInput;
  result: AnalysisResult;
  explanation: string | null;
  explanation_source: "ai" | "sablona" | null;
};

export type ReadinessState =
  | { state: "no_case" }
  | { state: "consumer" }
  | { state: "not_ready"; pending: number; processing: number; confirmed: number }
  | { state: "ready"; analysis: StoredAnalysis; caseId: string; companyName: string };

const pragueDate = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague" }).format(new Date());

/**
 * Výsledek pro firmu: vstupy jen z potvrzených hodnot (RLS), výpočet deterministicky v kódu,
 * uložení (append-only). Stejné vstupy + pravidla = vrátí uložený výsledek.
 */
export async function firmReadiness(session: Session): Promise<ReadinessState> {
  let state;
  try {
    state = await activeFirmCase(session);
  } catch {
    return { state: "no_case" };
  }
  const caseId = state.activeCase.id;
  const db = await getDb();
  const data = await db.asUser(dbClaims(session), async (sql) => {
    const [counts] = await sql.query<{ pending: number; processing: number }>(
      `select count(*) filter (where status in ('ke_kontrole','nelze_precist'))::int as pending,
              count(*) filter (where status in ('nahrano','zpracovava_se'))::int as processing
         from public.documents where case_id = $1`,
      [caseId],
    );
    const rows = await sql.query<ConfirmedRow>(
      `select cv.document_id, d.doc_type, d.original_filename, cv.field_key, cv.period_label, d.period_label as doc_period_label,
              cv.value_numeric::float8 as value_numeric, ev.source_page
         from public.confirmed_values cv
         join public.documents d on d.id = cv.document_id
         join public.extracted_values ev on ev.document_id = cv.document_id and ev.field_key = cv.field_key
        where cv.case_id = $1`,
      [caseId],
    );
    const [none] = await sql.query<{ n: number }>(
      "select count(*)::int as n from public.checklist_items where case_id = $1 and doc_type = 'prehled_uveru' and status = 'nepotrebuji'",
      [caseId],
    );
    const [company] = await sql.query<{ founded_on: string | null }>(
      "select founded_on::text from public.companies where id = (select company_id from public.cases where id = $1)",
      [caseId],
    );
    return { counts, rows, declaredNone: none.n > 0, foundedOn: company?.founded_on ?? null };
  });
  if (data.counts.pending > 0 || data.counts.processing > 0 || data.rows.length === 0)
    return {
      state: "not_ready",
      pending: data.counts.pending,
      processing: data.counts.processing,
      confirmed: data.rows.length,
    };

  const rules = await currentRules();
  const c = state.company;
  const input = buildAnalysisInput({
    rows: data.rows,
    entity: {
      name: c.name,
      isNaturalPerson: c.is_natural_person,
      taxRegime: c.tax_regime,
      foundedOn: data.foundedOn,
      insolvency: c.registry_flags?.insolvence ?? null,
      unreliableVatPayer: c.registry_flags?.nespolehlivy_platce_dph ?? null,
    },
    request: {
      purpose: state.activeCase.purpose_category,
      amount: state.activeCase.requested_amount ? Number(state.activeCase.requested_amount) : null,
    },
    debtsDeclaredNone: data.declaredNone,
    asOf: pragueDate(),
  });
  const inputHash = createHash("sha256")
    .update(JSON.stringify({ input, rules: rules.id, engine: ANALYSIS_ENGINE_VERSION }))
    .digest("hex");

  const existing = await latestAnalysis(session, caseId);
  await recordFunnel("analysis_viewed", caseId);
  if (existing && existing.input_hash === inputHash)
    return { state: "ready", analysis: existing, caseId, companyName: c.name };

  const result = analyze(input, rules.config);
  await db.asSystem(async (sql) => {
    await sql.query(
      `insert into public.analyses (case_id, rules_id, engine_version, input_hash, input, result, score, range_min, range_max)
       values ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7, $8, $9)`,
      [
        caseId,
        rules.id,
        ANALYSIS_ENGINE_VERSION,
        inputHash,
        JSON.stringify(input),
        JSON.stringify(result),
        result.score,
        result.capacity.headline?.low ?? null,
        result.capacity.headline?.high ?? null,
      ],
    );
    await moveCaseToResult(sql, caseId, session.userId);
  });
  const fresh = await latestAnalysis(session, caseId);
  return { state: "ready", analysis: fresh!, caseId, companyName: c.name };
}

async function moveCaseToResult(sql: Sql, caseId: string, userId: string) {
  const [moved] = await sql.query(
    "update public.cases set status = 'vysledek' where id = $1 and status = 'sber_podkladu' returning id",
    [caseId],
  );
  if (moved)
    await sql.query(
      "insert into public.case_status_history (case_id, from_status, to_status, changed_by, reason) values ($1, 'sber_podkladu', 'vysledek', $2, 'Spočítána připravenost')",
      [caseId, userId],
    );
}

async function latestAnalysis(session: Session, caseId: string) {
  const db = await getDb();
  const [row] = await db.asUser(dbClaims(session), (sql) =>
    sql.query<StoredAnalysis & { input_hash: string }>(
      `select a.id, a.created_at, a.input_hash, r.version as rules_version, a.input, a.result, a.explanation, a.explanation_source
         from public.analyses a left join public.bank_rules r on r.id = a.rules_id
        where a.case_id = $1 order by a.created_at desc limit 1`,
      [caseId],
    ),
  );
  return row ?? null;
}

/**
 * Vysvětlení k výsledku. AI dostane jen vypočtená čísla; výstup se kontroluje
 * (čísla, sliby, banky). Neprojde-li ani na druhý pokus, použije se šablona.
 */
export async function ensureExplanation(
  analysis: StoredAnalysis,
  caseId: string,
): Promise<{ sentences: string[]; source: "ai" | "sablona" }> {
  if (analysis.explanation)
    return {
      sentences: JSON.parse(analysis.explanation) as string[],
      source: analysis.explanation_source ?? "sablona",
    };
  const rules = await currentRules();
  const facts = explanationFacts(analysis.result, analysis.input);
  let sentences: string[] | null = null;
  let source: "ai" | "sablona" = "sablona";
  const usages: Array<{ usage: Parameters<typeof costUsd>[0] | null; outcome: string }> = [];
  const apiKey = (await aiBudgetOk(caseId)) ? process.env.ANTHROPIC_API_KEY : undefined;
  if (apiKey) {
    const { generateExplanation } = await import("../explanation/anthropic");
    let note: string | undefined;
    for (let attempt = 0; attempt < 2 && !sentences; attempt++) {
      const out = await generateExplanation(apiKey, facts, note);
      if (!out.ok) {
        usages.push({ usage: out.usage, outcome: out.outcome });
        if (out.outcome === "refusal") break;
        continue;
      }
      const check = checkExplanation(out.sentences, facts, rules.config.forbiddenTerms);
      usages.push({ usage: out.usage, outcome: check.ok ? "ok" : "invalid_output" });
      if (check.ok) {
        sentences = out.sentences;
        source = "ai";
      } else note = check.problems.slice(0, 3).join(" ");
    }
  }
  const finalSentences = sentences ?? templateExplanation(analysis.result);
  const db = await getDb();
  await db.asSystem(async (sql) => {
    await sql.query(
      "update public.analyses set explanation = $2, explanation_source = $3 where id = $1 and explanation is null",
      [analysis.id, JSON.stringify(finalSentences), source],
    );
    for (const u of usages)
      await sql.query(
        `insert into public.ai_usage (case_id, operation, model, input_tokens, output_tokens, cache_creation_input_tokens, cache_read_input_tokens, cost_usd, outcome)
         values ($1, 'explain', $2, $3, $4, $5, $6, $7, $8)`,
        [
          caseId,
          u.usage?.model ?? "neznamy",
          u.usage?.inputTokens ?? 0,
          u.usage?.outputTokens ?? 0,
          u.usage?.cacheCreationInputTokens ?? 0,
          u.usage?.cacheReadInputTokens ?? 0,
          u.usage ? costUsd(u.usage) : null,
          u.outcome,
        ],
      );
  });
  return { sentences: finalSentences, source };
}
