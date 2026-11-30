import { formatCzk } from "@/lib/format";
import type { AnalysisConfig, Condition, Criterion } from "./config";
import { annuityPayment, principalFromPayment, roundDown } from "./finance";
import { computeMetrics } from "./metrics";
import type { AnalysisInput, Metrics } from "./types";

/** Verze algoritmu (mění se při změně kódu výpočtu, ne pravidel). */
export const ANALYSIS_ENGINE_VERSION = "1.0.0";

export type CriterionResult = {
  key: string;
  label: string;
  explain: string;
  weight: number;
  value: number | null;
  bad: number;
  good: number;
  /** 0–1, null = nevyhodnoceno (chybí data). */
  fulfilment: number | null;
  points: number;
};

export type TermRange = { termMonths: number; low: number; high: number; monthlyAtHigh: number };

export type ImprovementItem = {
  key: string;
  kind: "knockout" | "improve" | "missing";
  title: string;
  action: string;
  /** Kolik bodů skóre to může přinést (odhad). */
  impact: number;
};

export type ProductRecommendation = {
  code: string;
  label: string;
  description: string;
  reason: string;
};

export type AnalysisResult = {
  engineVersion: string;
  score: number;
  band: { label: string; headline: string };
  headline: string;
  lowData: boolean;
  evaluatedWeightShare: number;
  criteria: CriterionResult[];
  knockouts: Array<{
    key: string;
    label: string;
    message: string;
    action: string;
    scoreCap: number;
    blocksEstimate: boolean;
  }>;
  metrics: Metrics;
  capacity: {
    blocked: boolean;
    blockedReason: string | null;
    maxMonthlyPayment: number | null;
    conservativeMonthlyPayment: number | null;
    defaultTermMonths: number;
    headline: TermRange | null;
    terms: TermRange[];
    caps: Array<{ label: string; value: number }>;
    /** v_rozpeti = požadovaná částka nepřesahuje horní hranici odhadu. */
    requested: { amount: number; monthly: number; position: "v_rozpeti" | "nad" } | null;
    assumedAnnualRate: number;
    stressedAnnualRate: number;
  };
  strengths: Array<{ key: string; text: string }>;
  improvements: ImprovementItem[];
  products: ProductRecommendation[];
};

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

export function fulfilment(value: number, bad: number, good: number) {
  return bad < good ? clamp01((value - bad) / (good - bad)) : clamp01((bad - value) / (bad - good));
}

export function conditionHolds(metrics: Metrics, c: Condition) {
  const x = metrics[c.metric].value;
  if (x === null) return false;
  switch (c.op) {
    case "gt":
      return x > c.value;
    case "gte":
      return x >= c.value;
    case "lt":
      return x < c.value;
    case "lte":
      return x <= c.value;
    case "eq":
      return x === c.value;
  }
}

function scoreCriterion(c: Criterion, metrics: Metrics): CriterionResult {
  const value = metrics[c.metric].value;
  let f: number | null;
  if (value === null) f = c.ifMissing === "skip" ? null : c.ifMissing === "full" ? 1 : 0;
  else f = fulfilment(value, c.bad, c.good);
  return {
    key: c.key,
    label: c.label,
    explain: c.explain,
    weight: c.weight,
    value,
    bad: c.bad,
    good: c.good,
    fulfilment: f,
    points: f === null ? 0 : c.weight * f,
  };
}

function fill(template: string, facts: Record<string, string>) {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => facts[k] ?? `{${k}}`);
}

/**
 * Celý deterministický výpočet. Žádná AI, žádný čas ani náhoda uvnitř (datum je ve vstupu).
 */
export function analyze(input: AnalysisInput, cfg: AnalysisConfig): AnalysisResult {
  const metrics = computeMetrics(input, cfg);

  // --- skóre
  const criteria = cfg.criteria.map((c) => scoreCriterion(c, metrics));
  const evaluatedWeight = criteria
    .filter((c) => c.fulfilment !== null)
    .reduce((s, c) => s + c.weight, 0);
  const points = criteria.reduce((s, c) => s + c.points, 0);
  const rawScore = evaluatedWeight > 0 ? (points / evaluatedWeight) * 100 : 0;
  const knockouts = cfg.knockouts
    .filter((k) => k.when.every((c) => conditionHolds(metrics, c)))
    .map(({ key, label, message, action, scoreCap, blocksEstimate }) => ({
      key,
      label,
      message,
      action,
      scoreCap,
      blocksEstimate,
    }));
  const cap = Math.min(100, ...knockouts.map((k) => k.scoreCap));
  const score = Math.round(Math.min(rawScore, cap));
  const bands = [...cfg.bands].sort((a, b) => b.min - a.min);
  const band = bands.find((b) => score >= b.min) ?? bands[bands.length - 1];
  const evaluatedWeightShare = evaluatedWeight / 100;
  const lowData = evaluatedWeightShare < cfg.minEvaluatedWeightShare;

  // --- kapacita a rozpětí
  const purpose = input.request.purpose ?? "jine";
  const rule = cfg.purposes[purpose] ??
    cfg.purposes.jine ?? {
      defaultTermMonths: 60,
      maxTermMonths: 84,
      turnoverCap: null,
      maxFinancingShare: null,
    };
  const ebitda = metrics.ebitda.value;
  const existing = metrics.existingMonthlyPayments.value ?? 0;
  const blockingKnockout = knockouts.find((k) => k.blocksEstimate);
  const blocked = !!blockingKnockout || ebitda === null || ebitda <= 0;
  const blockedReason = blockingKnockout
    ? blockingKnockout.message
    : ebitda === null
      ? "Bez potvrzeného zisku nebo výpisů nejde odhadnout, kolik zvládnete splácet."
      : ebitda <= 0
        ? "Provozní výsledek není kladný."
        : null;
  const stressedRate = cfg.assumedAnnualRate + cfg.stressRateAdd;
  const maxMonthly = !blocked ? Math.max(0, ebitda! / 12 / cfg.targetDscr - existing) : null;
  const consMonthly = !blocked ? Math.max(0, ebitda! / 12 / cfg.conservativeDscr - existing) : null;

  const caps: Array<{ label: string; value: number }> = [
    { label: "Strop aplikace", value: cfg.maxLoanAmount },
  ];
  if (!blocked)
    caps.push({
      label: `Celkový dluh nejvýš ${cfg.maxDebtToEbitda.toLocaleString("cs-CZ")}× EBITDA`,
      value: Math.max(0, cfg.maxDebtToEbitda * ebitda! - (metrics.debt.value ?? 0)),
    });
  if (rule.turnoverCap !== null && metrics.revenue.value)
    caps.push({
      label: `Nejvýš ${Math.round(rule.turnoverCap * 100)} % ročních tržeb`,
      value: rule.turnoverCap * metrics.revenue.value,
    });
  if (rule.maxFinancingShare !== null && metrics.investmentPrice.value)
    caps.push({
      label: `Nejvýš ${Math.round(rule.maxFinancingShare * 100)} % ceny investice`,
      value: rule.maxFinancingShare * metrics.investmentPrice.value,
    });
  const capValue = Math.min(...caps.map((c) => c.value));

  const terms: TermRange[] = blocked
    ? []
    : [
        ...new Set([
          ...cfg.termsMonths.filter((t) => t <= rule.maxTermMonths),
          rule.defaultTermMonths,
        ]),
      ]
        .sort((a, b) => a - b)
        .map((termMonths) => {
          const high = roundDown(
            Math.min(
              principalFromPayment(maxMonthly!, cfg.assumedAnnualRate, termMonths),
              capValue,
            ),
            cfg.roundingStep,
          );
          const low = roundDown(
            Math.min(principalFromPayment(consMonthly!, stressedRate, termMonths), capValue, high),
            cfg.roundingStep,
          );
          return {
            termMonths,
            low,
            high,
            monthlyAtHigh: Math.round(annuityPayment(high, cfg.assumedAnnualRate, termMonths)),
          };
        });
  const headlineRange = terms.find((t) => t.termMonths === rule.defaultTermMonths) ?? null;
  const feasible = headlineRange !== null && headlineRange.high >= cfg.minLoanAmount;
  const requestedAmount = input.request.amount;
  const requested =
    requestedAmount && headlineRange && feasible
      ? {
          amount: requestedAmount,
          monthly: Math.round(
            annuityPayment(requestedAmount, cfg.assumedAnnualRate, rule.defaultTermMonths),
          ),
          position: (requestedAmount > headlineRange.high ? "nad" : "v_rozpeti") as
            "v_rozpeti" | "nad",
        }
      : null;

  // --- „Co zlepšit“ seřazené podle dopadu
  const facts: Record<string, string> = {
    maxAmount: headlineRange ? formatCzk(headlineRange.high) : "—",
    term: `${Math.round(rule.defaultTermMonths / 12)} let`,
  };
  const improvements: ImprovementItem[] = [
    ...knockouts.map((k) => ({
      key: k.key,
      kind: "knockout" as const,
      title: k.label,
      action: k.action,
      impact: Math.max(0, Math.round(rawScore - k.scoreCap)) || 100,
    })),
    ...criteria
      .filter((c) => c.fulfilment !== null && c.fulfilment < 1)
      .map((c) => {
        const cfgC = cfg.criteria.find((x) => x.key === c.key)!;
        const gain = evaluatedWeight
          ? ((c.weight * (1 - c.fulfilment!)) / evaluatedWeight) * 100
          : 0;
        return {
          key: c.key,
          kind: "improve" as const,
          title: c.label,
          action: fill(cfgC.improve, facts),
          impact: Math.round(gain),
        };
      }),
    ...criteria
      .filter((c) => c.fulfilment === null)
      .map((c) => {
        const cfgC = cfg.criteria.find((x) => x.key === c.key)!;
        return {
          key: c.key,
          kind: "missing" as const,
          title: c.label,
          action: fill(cfgC.missing, facts),
          impact: Math.round(c.weight / 2),
        };
      }),
  ]
    .filter((i) => i.kind !== "improve" || i.impact >= 1)
    .sort((a, b) => b.impact - a.impact || (a.kind === "knockout" ? -1 : 1));

  if (requested?.position === "nad" && headlineRange) {
    improvements.splice(knockouts.length, 0, {
      key: "pozadovana_castka",
      kind: "improve",
      title: "Požadovaná částka",
      action: `Požadujete ${formatCzk(requested.amount)}, podle čísel je reálné nejvýš zhruba ${formatCzk(headlineRange.high)}. Zvažte nižší částku, delší splatnost nebo vlastní zdroje.`,
      impact: 0,
    });
  }

  const strengths = criteria
    .filter((c) => c.fulfilment !== null && c.fulfilment >= 0.8)
    .sort((a, b) => b.weight - a.weight)
    .map((c) => ({ key: c.key, text: cfg.criteria.find((x) => x.key === c.key)!.strength }));

  // --- doporučené financování (pravidla v konfiguraci)
  const products = knockouts.some((k) => k.key === "insolvence")
    ? []
    : cfg.products
        .filter(
          (p) =>
            p.purposes.includes(purpose) &&
            p.all.every((c) => conditionHolds(metrics, c)) &&
            (p.any.length === 0 || p.any.some((c) => conditionHolds(metrics, c))),
        )
        .sort((a, b) => a.priority - b.priority)
        .slice(0, 3)
        .map(({ code, label, description, reason }) => ({ code, label, description, reason }));

  const headline = blockingKnockout
    ? blockingKnockout.message
    : !feasible && !blocked
      ? "Podle čísel je zatím reálný jen velmi malý úvěr – podívejte se, co zlepšit."
      : band.headline;

  return {
    engineVersion: ANALYSIS_ENGINE_VERSION,
    score,
    band: { label: band.label, headline: band.headline },
    headline,
    lowData,
    evaluatedWeightShare,
    criteria,
    knockouts,
    metrics,
    capacity: {
      blocked: blocked || !feasible,
      blockedReason:
        blockedReason ?? (!feasible ? "Odhad vychází pod minimální rozumnou výši úvěru." : null),
      maxMonthlyPayment: maxMonthly === null ? null : Math.round(maxMonthly),
      conservativeMonthlyPayment: consMonthly === null ? null : Math.round(consMonthly),
      defaultTermMonths: rule.defaultTermMonths,
      headline: feasible ? headlineRange : null,
      terms: feasible ? terms : [],
      caps,
      requested,
      assumedAnnualRate: cfg.assumedAnnualRate,
      stressedAnnualRate: stressedRate,
    },
    strengths,
    improvements,
    products,
  };
}
