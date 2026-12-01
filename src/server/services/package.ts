import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { annuityPayment, termLabel } from "@/lib/analysis";
import { docTypeLabels, DOC_TYPES, type DocType } from "@/lib/documents/types";
import { xlsxToText } from "@/lib/documents/xlsx";
import { esgProgress, type EsgAnswers } from "@/lib/esg/questions";
import { formatCzk } from "@/lib/format";
import { repaymentPlan } from "@/lib/package/cashflow";
import { checkDraft, PLACEHOLDER_RE, templateTexts, type PackageFacts } from "@/lib/package/texts";
import { purposeLabels, type LoanPurpose } from "@/lib/scoring/config";
import { requestMeta } from "../auth/request";
import { dbClaims, type Session } from "../auth/session";
import { isDemo } from "../config";
import { getDb } from "../db";
import { DEMO_IDS } from "../demo/accounts";
import { costUsd } from "../extraction/pricing";
import { aiBudgetOk } from "../security/ai-budget";
import { recordFunnel } from "../telemetry/funnel";
import { decodeText } from "../jobs/extract-document";
import { renderPackagePdf, type AttachmentSource } from "../package/render";
import { getStorage } from "../storage";
import { currentRules, firmReadiness, type StoredAnalysis } from "./analysis";
import { recordConsent } from "./consents";
import { audit } from "./documents";

export class PackageError extends Error {}

type CompanyRow = {
  id: string;
  name: string;
  ico: string;
  dic: string | null;
  legal_form: string | null;
  is_natural_person: boolean;
  address: { text?: string } | null;
  founded_on: string | null;
  nace: string[];
};

export type PackageTexts = {
  company_summary: string;
  purpose_text: string;
  draft_source: "ai" | "sablona";
  draft_company_summary: string;
  draft_purpose_text: string;
  edited_at: string | null;
};

export type PackageVersion = {
  id: string;
  version: number;
  page_count: number;
  size_bytes: number;
  created_at: string;
  contents: { attachments?: Array<{ title: string }> };
};

/** Kontext pro balíček: výsledek (z potvrzených čísel), firma, případ. */
export async function packageContext(session: Session) {
  const readiness = await firmReadiness(session);
  if (readiness.state !== "ready") return null;
  const db = await getDb();
  const data = await db.asUser(dbClaims(session), async (sql) => {
    const [kase] = await sql.query<{
      id: string;
      status: string;
      organization_id: string;
      purpose_category: string | null;
      purpose_description: string | null;
      requested_amount: string | null;
      assigned_advisor_id: string | null;
    }>(
      "select id, status, organization_id, purpose_category, purpose_description, requested_amount, assigned_advisor_id from public.cases where id = $1",
      [readiness.caseId],
    );
    const [company] = await sql.query<CompanyRow>(
      `select c.id, c.name, c.ico, c.dic, c.legal_form, c.is_natural_person, c.address, c.founded_on::text,
              coalesce(array(select jsonb_array_elements_text(c.registry_data #> '{profile,ares,data,nace}')), '{}') as nace
         from public.companies c where c.id = (select company_id from public.cases where id = $1)`,
      [readiness.caseId],
    );
    return { kase, company };
  });
  return { analysis: readiness.analysis, kase: data.kase, company: data.company };
}
type Context = NonNullable<Awaited<ReturnType<typeof packageContext>>>;

function confirmedText(analysis: StoredAnalysis) {
  return analysis.input.investment;
}

async function investmentTexts(session: Session, caseId: string) {
  const db = await getDb();
  const rows = await db.asUser(dbClaims(session), (sql) =>
    sql.query<{ field_key: string; value_text: string | null }>(
      `select v.field_key, v.value_text from public.confirmed_values v join public.documents d on d.id = v.document_id
        where v.case_id = $1 and d.doc_type = 'nabidka_faktura' and v.value_text is not null`,
      [caseId],
    ),
  );
  return Object.fromEntries(rows.map((r) => [r.field_key, r.value_text]));
}

function loanTerms(ctx: Context) {
  const r = ctx.analysis.result;
  const amount = ctx.kase.requested_amount
    ? Number(ctx.kase.requested_amount)
    : (r.capacity.headline?.high ?? null);
  return { amount, termMonths: r.capacity.defaultTermMonths, rate: r.capacity.assumedAnnualRate };
}

export async function packageFacts(session: Session, ctx: Context): Promise<PackageFacts> {
  const { amount, termMonths, rate } = loanTerms(ctx);
  const inv = confirmedText(ctx.analysis);
  const texts = await investmentTexts(session, ctx.kase.id);
  const price = inv?.priceWithoutVat?.value ?? inv?.priceWithVat?.value ?? null;
  const own = price && amount && price > amount ? price - amount : null;
  return {
    nazev: ctx.company.name,
    ico: ctx.company.ico,
    pravni_forma:
      ctx.company.legal_form ??
      (ctx.company.is_natural_person ? "Fyzická osoba podnikající" : "Obchodní společnost"),
    sidlo: ctx.company.address?.text ?? null,
    rok_vzniku: ctx.company.founded_on?.slice(0, 4) ?? null,
    obor: null, // [DOPLNIT] číselník CZ-NACE pro názvy oborů
    ucel: purposeLabels[(ctx.kase.purpose_category ?? "jine") as LoanPurpose],
    popis_od_firmy: ctx.kase.purpose_description,
    pozadovana_castka: amount ? formatCzk(amount) : null,
    investice:
      price || texts.predmet
        ? {
            predmet: texts.predmet ?? null,
            dodavatel: texts.dodavatel ?? null,
            cena_bez_dph: price ? formatCzk(price) : null,
            vlastni_zdroje: own ? formatCzk(own) : null,
          }
        : null,
    cisla: ctx.analysis.input.years.slice(0, 2).map((y) => ({
      rok: y.period,
      trzby: y.revenue ? formatCzk(y.revenue.value) : null,
      ebitda:
        y === ctx.analysis.input.years[0] && ctx.analysis.result.metrics.ebitda.value !== null
          ? formatCzk(Math.round(ctx.analysis.result.metrics.ebitda.value))
          : null,
      zisk: y.profitBeforeTax ? formatCzk(y.profitBeforeTax.value) : null,
    })),
    splatnost: termLabel(termMonths),
    mesicni_splatka: amount
      ? formatCzk(Math.round(annuityPayment(amount, rate, termMonths)))
      : null,
  };
}

/** Návrh textů: AI jen z faktů (kontrola čísel a zakázaných výrazů), jinak šablona. Uloží se jednou. */
export async function ensureTexts(session: Session, ctx: Context): Promise<PackageTexts> {
  const db = await getDb();
  const existing = await readTexts(session, ctx.kase.id);
  if (existing) return existing;
  const facts = await packageFacts(session, ctx);
  const rules = await currentRules();
  let draft = templateTexts(facts);
  let source: "ai" | "sablona" = "sablona";
  const usages: Array<{ usage: Parameters<typeof costUsd>[0] | null; outcome: string }> = [];
  const apiKey = (await aiBudgetOk(ctx.kase.id)) ? process.env.ANTHROPIC_API_KEY : undefined;
  if (apiKey) {
    const { generatePackageTexts } = await import("../package/ai-texts");
    let note: string | undefined;
    for (let attempt = 0; attempt < 2; attempt++) {
      const out = await generatePackageTexts(apiKey, facts, note);
      if (!out.ok) {
        usages.push({ usage: out.usage, outcome: out.outcome });
        if (out.outcome === "refusal") break;
        continue;
      }
      const problems = [
        ...checkDraft(out.companySummary, facts, rules.config.forbiddenTerms),
        ...checkDraft(out.purposeText, facts, rules.config.forbiddenTerms),
      ];
      usages.push({ usage: out.usage, outcome: problems.length ? "invalid_output" : "ok" });
      if (!problems.length) {
        draft = { companySummary: out.companySummary, purposeText: out.purposeText };
        source = "ai";
        break;
      }
      note = problems.slice(0, 3).join(" ");
    }
  }
  await db.asSystem(async (sql) => {
    await sql.query(
      `insert into public.package_texts (case_id, company_summary, purpose_text, draft_source, draft_company_summary, draft_purpose_text)
       values ($1, $2, $3, $4, $2, $3) on conflict (case_id) do nothing`,
      [ctx.kase.id, draft.companySummary, draft.purposeText, source],
    );
    for (const u of usages)
      await sql.query(
        `insert into public.ai_usage (case_id, operation, model, input_tokens, output_tokens, cost_usd, outcome) values ($1, 'draft', $2, $3, $4, $5, $6)`,
        [
          ctx.kase.id,
          u.usage?.model ?? "neznamy",
          u.usage?.inputTokens ?? 0,
          u.usage?.outputTokens ?? 0,
          u.usage ? costUsd(u.usage) : null,
          u.outcome,
        ],
      );
  });
  return (await readTexts(session, ctx.kase.id))!;
}

async function readTexts(session: Session, caseId: string) {
  const db = await getDb();
  const [row] = await db.asUser(dbClaims(session), (sql) =>
    sql.query<PackageTexts>(
      "select company_summary, purpose_text, draft_source, draft_company_summary, draft_purpose_text, edited_at from public.package_texts where case_id = $1",
      [caseId],
    ),
  );
  return row ?? null;
}

export async function saveTexts(
  session: Session,
  caseId: string,
  texts: { companySummary: string; purposeText: string },
) {
  const db = await getDb();
  const rows = await db.asUser(dbClaims(session), (sql) =>
    sql.query(
      "update public.package_texts set company_summary = $2, purpose_text = $3 where case_id = $1 returning case_id",
      [caseId, texts.companySummary.trim(), texts.purposeText.trim()],
    ),
  );
  if (!rows.length) throw new PackageError("Texty teď nejde upravit.");
}

export async function readEsg(session: Session, caseId: string) {
  const db = await getDb();
  const [row] = await db.asUser(dbClaims(session), (sql) =>
    sql.query<{
      answers: EsgAnswers;
      prefilled: Record<string, { value: string; source: string }>;
      completed_at: string | null;
    }>("select answers, prefilled, completed_at from public.esg_answers where case_id = $1", [
      caseId,
    ]),
  );
  return row ?? null;
}

export type PackageCheckItem = {
  key: string;
  label: string;
  done: boolean;
  detail: string;
  href?: string;
  required: boolean;
};

/** Co je hotovo a co chybí – pro obrazovku balíčku. */
export async function packageChecklist(
  session: Session,
  ctx: Context,
): Promise<PackageCheckItem[]> {
  const db = await getDb();
  const [docs] = await db.asUser(dbClaims(session), (sql) =>
    sql.query<{ missing_required: number; missing_titles: string[] }>(
      `select count(*)::int as missing_required, coalesce(array_agg(title), '{}') as missing_titles
         from public.checklist_items where case_id = $1 and required and status = 'chybi'`,
      [ctx.kase.id],
    ),
  );
  const texts = await readTexts(session, ctx.kase.id);
  const esg = await readEsg(session, ctx.kase.id);
  const progress = esgProgress(esg?.answers ?? {});
  const placeholders = texts
    ? PLACEHOLDER_RE.test(texts.company_summary) || PLACEHOLDER_RE.test(texts.purpose_text)
    : true;
  return [
    {
      key: "vysledek",
      label: "Výsledek připravenosti",
      done: true,
      detail: `Skóre ${ctx.analysis.result.score} ze 100 z potvrzených čísel.`,
      href: "/firma/pruvodce/vysledek",
      required: true,
    },
    {
      key: "dokumenty",
      label: "Povinné dokumenty",
      done: docs.missing_required === 0,
      detail: docs.missing_required
        ? `Chybí: ${docs.missing_titles.join(", ")}.`
        : "Všechny povinné dokumenty jsou nahrané a zkontrolované.",
      href: "/firma/pruvodce/dokumenty",
      required: false,
    },
    {
      key: "texty",
      label: "Texty o firmě a účelu",
      done: !!texts?.edited_at && !placeholders,
      detail: !texts
        ? "Připravíme návrh."
        : placeholders
          ? "Doplňte místa označená [Doplňte …]."
          : texts.edited_at
            ? "Zkontrolované a upravené."
            : "Návrh čeká na vaši kontrolu.",
      href: "/firma/pruvodce/balicek/texty",
      required: true,
    },
    {
      key: "esg",
      label: "ESG dotazník",
      done: progress.complete,
      detail: progress.complete
        ? "Vyplněný."
        : `Zodpovězeno ${progress.answered} z ${progress.total} otázek. Banky ho u úvěrů často chtějí.`,
      href: "/firma/pruvodce/balicek/esg",
      required: false,
    },
  ];
}

const DOC_ORDER: DocType[] = [
  "danove_priznani",
  "vysledovka",
  "rozvaha",
  "vypis_z_uctu",
  "prehled_uveru",
  "nabidka_faktura",
  "ostatni",
];

/** Vygeneruje novou verzi balíčku (PDF), uloží do privátního úložiště a zapíše verzi. */
export async function generatePackage(session: Session) {
  const ctx = await packageContext(session);
  if (!ctx) throw new PackageError("Nejdřív spočítejte připravenost z potvrzených čísel.");
  const texts = await readTexts(session, ctx.kase.id);
  if (!texts) throw new PackageError("Nejdřív zkontrolujte texty.");
  if (PLACEHOLDER_RE.test(texts.company_summary) || PLACEHOLDER_RE.test(texts.purpose_text))
    throw new PackageError(
      "V textech zůstala místa k doplnění v hranatých závorkách. Doplňte je, nebo je smažte.",
    );
  const db = await getDb();
  const docs = await db.asUser(dbClaims(session), (sql) =>
    sql.query<{
      id: string;
      doc_type: DocType;
      period_label: string | null;
      original_filename: string;
      mime_type: string;
      storage_path: string;
    }>(
      "select id, doc_type, period_label, original_filename, mime_type, storage_path from public.documents where case_id = $1 and status = 'zkontrolovano' order by created_at",
      [ctx.kase.id],
    ),
  );
  docs.sort(
    (a, b) =>
      DOC_ORDER.indexOf(a.doc_type) - DOC_ORDER.indexOf(b.doc_type) ||
      (b.period_label ?? "").localeCompare(a.period_label ?? ""),
  );
  const storage = await getStorage();
  const sources: AttachmentSource[] = [];
  for (const d of docs) {
    const bytes = await storage.get(d.storage_path);
    sources.push({
      title: `${docTypeLabels[d.doc_type]}${d.period_label ? ` ${d.period_label}` : ""}`,
      docType: d.doc_type,
      period: d.period_label,
      filename: d.original_filename,
      mime: d.mime_type,
      bytes,
      text:
        d.mime_type === "text/csv"
          ? decodeText(bytes)
          : d.mime_type.includes("spreadsheet")
            ? xlsxToText(bytes).text
            : undefined,
    });
  }

  const r = ctx.analysis.result;
  const { amount, termMonths, rate } = loanTerms(ctx);
  const ebitda = r.metrics.ebitda.value;
  const existingMonthly = r.metrics.existingMonthlyPayments.value ?? 0;
  const inv = ctx.analysis.input.investment;
  const invTexts = await investmentTexts(session, ctx.kase.id);
  const price = inv?.priceWithoutVat?.value ?? inv?.priceWithVat?.value ?? null;
  const usage =
    price && amount
      ? [
          {
            item: `${invTexts.predmet ?? "Investice podle nabídky"} – cena bez DPH`,
            amount: price,
          },
          ...(price > amount ? [{ item: "Z toho vlastní zdroje", amount: -(price - amount) }] : []),
        ]
      : amount
        ? [{ item: purposeLabels[(ctx.kase.purpose_category ?? "jine") as LoanPurpose], amount }]
        : [];
  const esg = await readEsg(session, ctx.kase.id);
  const [{ next }] = await db.asUser(dbClaims(session), (sql) =>
    sql.query<{ next: number }>(
      "select coalesce(max(version), 0) + 1 as next from public.generated_packages where case_id = $1",
      [ctx.kase.id],
    ),
  );
  const generatedAt = new Date().toISOString();
  const pdf = await renderPackagePdf(
    {
      version: next,
      generatedAt,
      company: {
        name: ctx.company.name,
        ico: ctx.company.ico,
        dic: ctx.company.dic,
        legalForm: ctx.company.legal_form ?? "—",
        address: ctx.company.address?.text ?? null,
        foundedOn: ctx.company.founded_on,
        isNaturalPerson: ctx.company.is_natural_person,
        nace: ctx.company.nace ?? [],
      },
      request: {
        purposeLabel: purposeLabels[(ctx.kase.purpose_category ?? "jine") as LoanPurpose],
        amount,
        description: ctx.kase.purpose_description,
      },
      texts: { companySummary: texts.company_summary, purposeText: texts.purpose_text },
      analysis: { result: r, input: ctx.analysis.input, rulesVersion: ctx.analysis.rules_version },
      usage,
      plan:
        ebitda && ebitda > 0 && amount
          ? {
              years: repaymentPlan({
                ebitda,
                existingMonthly,
                amount,
                annualRate: rate,
                termMonths,
              }),
              amount,
              termMonths,
              annualRate: rate,
              ebitda,
              existingMonthly,
            }
          : null,
      esg:
        esg && Object.keys(esg.answers).length
          ? { answers: esg.answers, complete: esgProgress(esg.answers).complete }
          : null,
    },
    sources,
  );

  const path = `${ctx.kase.organization_id}/${ctx.kase.id}/balicky/${randomUUID()}.pdf`;
  await storage.put(path, pdf.bytes, "application/pdf");
  try {
    const [row] = await db.asSystem((sql) =>
      sql.query<{ id: string }>(
        `insert into public.generated_packages (case_id, organization_id, version, storage_path, size_bytes, sha256, page_count, analysis_id, contents, created_by)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10) returning id`,
        [
          ctx.kase.id,
          ctx.kase.organization_id,
          next,
          path,
          pdf.bytes.byteLength,
          createHash("sha256").update(pdf.bytes).digest("hex"),
          pdf.pageCount,
          ctx.analysis.id,
          JSON.stringify({
            sections: pdf.sections,
            attachments: pdf.attachments,
            score: r.score,
            esg: !!esg,
          }),
          session.userId,
        ],
      ),
    );
    await recordFunnel("package_generated", ctx.kase.id);
    return { id: row.id, version: next };
  } catch (error) {
    await storage.remove([path]).catch(() => undefined);
    throw error;
  }
}

export async function listPackages(session: Session, caseId: string) {
  const db = await getDb();
  return db.asUser(dbClaims(session), (sql) =>
    sql.query<PackageVersion>(
      "select id, version, page_count, size_bytes::int as size_bytes, created_at, contents from public.generated_packages where case_id = $1 order by version desc",
      [caseId],
    ),
  );
}

/** Podepsaný odkaz (60 s) na verzi balíčku – po ověření přes RLS, s auditem. Funguje i pro přiřazeného poradce. */
export async function packageUrl(session: Session, id: string, download: boolean) {
  const db = await getDb();
  const [row] = await db.asUser(dbClaims(session), (sql) =>
    sql.query<{ storage_path: string; version: number; case_id: string; organization_id: string }>(
      "select storage_path, version, case_id, organization_id from public.generated_packages where id = $1",
      [id],
    ),
  );
  if (!row) return null;
  await db.asSystem((sql) =>
    audit(sql, session, {
      action: download ? "package.download" : "package.view",
      entityType: "generated_packages",
      entityId: id,
      caseId: row.case_id,
      organizationId: row.organization_id,
    }),
  );
  return (await getStorage()).signedUrl(
    row.storage_path,
    download ? { download: `balicek-pro-banku-v${row.version}.pdf` } : undefined,
  );
}

/**
 * Předání poradci: souhlas (verzovaný, logovaný) → přidělení poradce → přechod stavu vysledek → predano
 * (přes databázovou funkci, notifikace vytvoří trigger).
 */
export async function handOver(session: Session, consent: boolean) {
  if (!consent) throw new PackageError("Bez souhlasu s předáním nemůžeme případ poradci poslat.");
  const ctx = await packageContext(session);
  if (!ctx) throw new PackageError("Nejdřív spočítejte připravenost.");
  if (ctx.kase.status !== "vysledek") throw new PackageError("Případ už je předaný.");
  const packages = await listPackages(session, ctx.kase.id);
  if (!packages.length) throw new PackageError("Nejdřív vygenerujte balíček.");
  const meta = await requestMeta();
  await recordConsent(session, {
    type: "predani_poradci",
    granted: true,
    ip: meta.ip,
    userAgent: meta.userAgent,
    source: "predani",
  });
  const db = await getDb();
  // [DOPLNIT pravidla přiřazování poradců]. Demo: smyšlená poradkyně Lucie; jinak přiřadí admin.
  if (isDemo)
    await db.asSystem((sql) =>
      sql.query(
        "update public.cases set assigned_advisor_id = $2, advisory_org_id = $3 where id = $1 and assigned_advisor_id is null",
        [ctx.kase.id, DEMO_IDS.lucie, DEMO_IDS.advisoryOrg],
      ),
    );
  await db.asUser(dbClaims(session), (sql) =>
    sql.query("select public.transition_case_status($1, 'predano', null)", [ctx.kase.id]),
  );
  await recordFunnel("handed_to_advisor", ctx.kase.id);
}

export const isDocType = (x: string): x is DocType => (DOC_TYPES as readonly string[]).includes(x);
