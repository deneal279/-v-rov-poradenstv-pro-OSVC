import { docTypeLabels, type DocType } from "@/lib/documents/types";
import type { AnalysisInput, Source, Sourced, Statement, YearFinancials } from "./types";

/** Potvrzená hodnota z DB (pohled confirmed_values + dokument). */
export type ConfirmedRow = {
  document_id: string;
  doc_type: DocType;
  original_filename: string;
  field_key: string;
  period_label: string | null;
  doc_period_label: string | null;
  value_numeric: number | null;
  source_page: number | null;
};

export type EntityFacts = AnalysisInput["entity"];

const yearOf = (label: string | null) => label?.match(/(?:19|20)\d{2}/g)?.pop() ?? null;
function monthPeriod(label: string | null) {
  const m = label?.match(/(\d{1,2})\s*[/.-]\s*((?:19|20)\d{2})/);
  return m ? `${Number(m[1])}/${m[2]}` : (yearOf(label) ?? "neuvedeno");
}
/** Řazení „10/2026“ i „2025“ od nejnovějšího. */
function periodKey(p: string) {
  const m = p.match(/^(\d{1,2})\/(\d{4})$/);
  if (m) return Number(m[2]) * 100 + Number(m[1]);
  const y = p.match(/\d{4}/);
  return y ? Number(y[0]) * 100 + 13 : 0;
}

function source(row: ConfirmedRow): Source {
  const period = row.period_label ?? row.doc_period_label;
  return {
    label: `${docTypeLabels[row.doc_type]}${period ? ` ${period}` : ""}${row.source_page ? `, str. ${row.source_page}` : ""}`,
    documentId: row.document_id,
    page: row.source_page,
  };
}

const YEAR_FIELDS: Partial<Record<DocType, Record<string, keyof Omit<YearFinancials, "period">>>> =
  {
    vysledovka: {
      obrat: "revenue",
      provozni_vysledek: "operatingProfit",
      vysledek_hospodareni: "profitBeforeTax",
      odpisy: "depreciation",
      nakladove_uroky: "interestExpense",
    },
    danove_priznani: {
      obrat: "revenue",
      zaklad_dane: "taxBase",
      vysledek_hospodareni: "profitBeforeTax",
      odpisy: "depreciation",
    },
  };
// Výkaz má přednost před přiznáním (podrobnější); proto se zpracuje první.
const DOC_PRIORITY: DocType[] = [
  "vysledovka",
  "danove_priznani",
  "rozvaha",
  "prehled_uveru",
  "vypis_z_uctu",
  "nabidka_faktura",
  "ostatni",
];

/** Sestaví vstup výpočtu z potvrzených hodnot. Čistá funkce – testovatelná bez DB. */
export function buildAnalysisInput(params: {
  rows: ConfirmedRow[];
  entity: EntityFacts;
  request: AnalysisInput["request"];
  debtsDeclaredNone: boolean;
  asOf: string;
}): AnalysisInput {
  const rows = [...params.rows]
    .filter((r) => r.value_numeric !== null)
    .sort((a, b) => DOC_PRIORITY.indexOf(a.doc_type) - DOC_PRIORITY.indexOf(b.doc_type));
  const years = new Map<string, YearFinancials>();
  const balances = new Map<string, NonNullable<AnalysisInput["balance"]>>();
  const debtDocs = new Map<string, AnalysisInput["debts"] & { period: string }>();
  const statements = new Map<string, Statement>();
  let investment: AnalysisInput["investment"] = null;

  for (const row of rows) {
    const s: Sourced = { value: Number(row.value_numeric), source: source(row) };
    const period = row.period_label ?? row.doc_period_label;
    const yearFields = YEAR_FIELDS[row.doc_type];
    if (yearFields) {
      const target = yearFields[row.field_key];
      const year = yearOf(period);
      if (!target || !year) continue;
      const y = years.get(year) ?? { period: year };
      if (y[target] === undefined) y[target] = s;
      years.set(year, y);
      continue;
    }
    if (row.doc_type === "rozvaha") {
      const key = yearOf(period) ?? "neuvedeno";
      const b = balances.get(key) ?? { period: key };
      const map: Record<string, keyof Omit<NonNullable<AnalysisInput["balance"]>, "period">> = {
        aktiva_celkem: "totalAssets",
        vlastni_kapital: "equity",
        zavazky_celkem: "liabilities",
        bankovni_uvery: "bankDebt",
        penezni_prostredky: "cash",
      };
      if (map[row.field_key]) b[map[row.field_key]] = s;
      balances.set(key, b);
    } else if (row.doc_type === "prehled_uveru") {
      const d = debtDocs.get(row.document_id) ?? { declaredNone: false, period: period ?? "" };
      if (row.field_key === "zustatek_uveru") d.outstanding = s;
      if (row.field_key === "mesicni_splatky") d.monthlyPayments = s;
      if (row.field_key === "pocet_uveru") d.count = s;
      debtDocs.set(row.document_id, d);
    } else if (row.doc_type === "vypis_z_uctu") {
      const st = statements.get(row.document_id) ?? { period: monthPeriod(period) };
      const map: Record<string, keyof Omit<Statement, "period">> = {
        pocatecni_zustatek: "opening",
        konecny_zustatek: "closing",
        prumerny_zustatek: "average",
        prijmy_celkem: "inflow",
        vydaje_celkem: "outflow",
        mesicni_splatky: "loanPayments",
      };
      if (map[row.field_key]) st[map[row.field_key]] = s;
      statements.set(row.document_id, st);
    } else if (row.doc_type === "nabidka_faktura") {
      investment ??= {};
      if (row.field_key === "cena_s_dph") investment.priceWithVat = s;
      if (row.field_key === "cena_bez_dph") investment.priceWithoutVat = s;
    }
  }

  const latest = <T extends { period: string | null }>(m: Map<string, T>) =>
    [...m.values()].sort((a, b) => periodKey(b.period ?? "") - periodKey(a.period ?? ""))[0];
  const debt = latest(debtDocs);
  return {
    entity: params.entity,
    request: params.request,
    asOf: params.asOf,
    years: [...years.values()].sort((a, b) => periodKey(b.period) - periodKey(a.period)),
    balance: latest(balances) ?? null,
    debts: debt
      ? {
          outstanding: debt.outstanding,
          monthlyPayments: debt.monthlyPayments,
          count: debt.count,
          declaredNone: false,
        }
      : { declaredNone: params.debtsDeclaredNone },
    statements: [...statements.values()].sort((a, b) => periodKey(b.period) - periodKey(a.period)),
    investment,
  };
}
