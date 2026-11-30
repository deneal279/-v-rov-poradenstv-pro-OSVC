import { formatCzk, formatDecimal, formatPercent } from "@/lib/format";
import { purposeLabels, type LoanPurpose } from "@/lib/scoring/config";
import type { AnalysisResult } from "./analyze";
import type { AnalysisInput } from "./types";

/**
 * Podklady pro vysvětlení: JEN vypočtená čísla (už naformátovaná) a pravidla.
 * AI je smí jen převyprávět – kontrola níže hlídá, že žádné číslo nepřidá ani nezmění.
 */
export type ExplanationFacts = Record<string, unknown>;

export const termLabel = (months: number) =>
  months % 12 === 0
    ? `${months / 12} ${months / 12 === 1 ? "rok" : months / 12 < 5 ? "roky" : "let"}`
    : `${months} měsíců`;

export function metricDisplay(key: string, value: number | null): string {
  if (value === null) return "nelze spočítat";
  switch (key) {
    case "dscr":
    case "dscrWithRequest":
    case "debtToEbitda":
    case "liquidityMonths":
      return formatDecimal(value, 1);
    case "equityRatio":
    case "revenueTrend":
    case "ebitdaMargin":
    case "leverage":
    case "inflowVolatility":
    case "dataCompleteness":
      return formatPercent(value, 0);
    case "historyMonths":
      return `${Math.round(value)} měsíců`;
    default:
      return formatCzk(Math.round(value));
  }
}

export function explanationFacts(result: AnalysisResult, input: AnalysisInput): ExplanationFacts {
  const c = result.capacity;
  return {
    firma: input.entity.isNaturalPerson ? "OSVČ" : "obchodní společnost",
    ucel: input.request.purpose ? purposeLabels[input.request.purpose as LoanPurpose] : "neuvedeno",
    pozadovana_castka: input.request.amount ? formatCzk(input.request.amount) : "neuvedeno",
    skore: `${result.score} ze 100`,
    hodnoceni: result.band.label,
    malo_dat: result.lowData,
    rozpeti: c.headline
      ? {
          od: formatCzk(c.headline.low),
          do: formatCzk(c.headline.high),
          splatnost: termLabel(c.headline.termMonths),
          mesicni_splatka_nejvys: formatCzk(c.headline.monthlyAtHigh),
        }
      : { nelze: c.blockedReason },
    pozadovana_castka_vuci_odhadu: c.requested
      ? c.requested.position === "nad"
        ? "nad odhadem"
        : "v rámci odhadu"
      : "neuvedeno",
    zavazne_prekazky: result.knockouts.map((k) => k.message),
    kriteria: result.criteria.map((k) => ({
      nazev: k.label,
      hodnota: metricDisplay(k.key === "dscr" ? "dscrWithRequest" : keyToMetric(k.key), k.value),
      splneno: k.fulfilment === null ? "chybí data" : formatPercent(k.fulfilment, 0),
    })),
    silne_stranky: result.strengths.map((s) => s.text),
    co_zlepsit: result.improvements.slice(0, 3).map((i) => `${i.title}: ${i.action}`),
    doporucene_financovani: result.products.map((p) => p.label),
  };
}

function keyToMetric(criterionKey: string) {
  return (
    (
      {
        debt_to_ebitda: "debtToEbitda",
        equity_ratio: "equityRatio",
        revenue_trend: "revenueTrend",
        ebitda_margin: "ebitdaMargin",
        liquidity: "liquidityMonths",
        history: "historyMonths",
        completeness: "dataCompleteness",
      } as Record<string, string>
    )[criterionKey] ?? criterionKey
  );
}

const NUMBER_RE = /\d(?:[\d\s  .,]*\d)?/g;
const normNumber = (raw: string) => raw.replace(/[\s  ]/g, "").replace(/\.$/, "");
const normText = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Čísla, která se v podkladech vyskytují (tj. smí se objevit i ve vysvětlení). */
export function allowedNumbers(facts: ExplanationFacts) {
  return new Set((JSON.stringify(facts).match(NUMBER_RE) ?? []).map(normNumber));
}

const PROMISES = [
  /\b(bude|budou|je|jsou)\s+(vam\s+)?(urcite\s+)?schvalen/,
  /\bschvalime\b/,
  /\bgarant/,
  /\bzarucen/,
  /\burcite\s+(dostanete|ziskate)/,
  /\bjiste\s+(dostanete|ziskate)/,
  /\bnabizime\s+(vam\s+)?(urok|sazb)/,
];

export type ExplanationCheck = { ok: true } | { ok: false; problems: string[] };

/** Kontrola výstupu AI: počet vět, žádná nová čísla, žádné sliby, žádné banky. */
export function checkExplanation(
  sentences: string[],
  facts: ExplanationFacts,
  forbiddenTerms: string[],
): ExplanationCheck {
  const problems: string[] = [];
  if (sentences.length < 5 || sentences.length > 8)
    problems.push(`Počet vět ${sentences.length} (má být 5–8).`);
  const allowed = allowedNumbers(facts);
  const text = sentences.join(" ");
  for (const raw of text.match(NUMBER_RE) ?? []) {
    const n = normNumber(raw);
    const small = /^\d+$/.test(n) && Number(n) <= 12;
    if (!small && !allowed.has(n))
      problems.push(`Číslo „${raw.trim()}“ není ve vypočtených podkladech.`);
  }
  const lower = normText(text);
  for (const term of forbiddenTerms)
    if (lower.includes(normText(term))) problems.push(`Zakázaný výraz „${term}“.`);
  for (const re of PROMISES)
    if (re.test(lower)) problems.push("Text slibuje schválení nebo podmínky.");
  for (const s of sentences) if (s.length > 320) problems.push("Příliš dlouhá věta.");
  return problems.length ? { ok: false, problems } : { ok: true };
}

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Deterministická náhrada AI vysvětlení (demo, výpadek, neplatný výstup). */
export function templateExplanation(result: AnalysisResult): string[] {
  const s: string[] = [];
  const c = result.capacity;
  s.push(
    `Podle potvrzených čísel vychází skóre připravenosti ${result.score} ze 100, tedy „${lowerFirst(result.band.label)}“.`,
  );
  if (result.knockouts.length) s.push(result.knockouts[0].message);
  if (c.headline) {
    const amount =
      c.headline.low === c.headline.high
        ? `až ${formatCzk(c.headline.high)}`
        : `zhruba ${formatCzk(c.headline.low)} až ${formatCzk(c.headline.high)}`;
    s.push(
      `Orientačně to vychází na úvěr ${amount} se splatností ${termLabel(c.headline.termMonths)}.`,
    );
    s.push(`Splátka u horní hranice by byla kolem ${formatCzk(c.headline.monthlyAtHigh)} měsíčně.`);
  } else if (!result.knockouts.length && c.blockedReason) {
    s.push(`Výši úvěru zatím neodhadujeme: ${lowerFirst(c.blockedReason)}`);
  }
  s.push(
    result.strengths.length
      ? `Silnou stránkou je, že ${lowerFirst(result.strengths[0].text)}`
      : "Výraznou silnou stránku zatím čísla neukazují.",
  );
  const improve = result.improvements.filter((i) => i.kind !== "knockout");
  if (improve[0]) s.push(`Nejvíc by pomohlo: ${lowerFirst(improve[0].action)}`);
  if (improve[1] && s.length < 6) s.push(`Dále: ${lowerFirst(improve[1].action)}`);
  if (result.products.length)
    s.push(
      `Podle účelu a čísel dává smysl ${result.products.map((p) => lowerFirst(p.label)).join(", ")}.`,
    );
  else s.push("Vhodné řešení s vámi individuálně probere poradce.");
  s.push(
    "Jde o odhad z vašich dokumentů, ne o nabídku banky – konečné posouzení udělá poradce a banka.",
  );
  while (s.length < 5) s.splice(s.length - 1, 0, "Čím úplnější podklady, tím přesnější odhad.");
  return s.slice(0, 8).map((x) => (/[.!?]$/.test(x) ? x : `${x}.`));
}
