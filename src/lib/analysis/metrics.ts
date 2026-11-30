import { formatCzk } from "@/lib/format";
import type { AnalysisConfig } from "./config";
import { annuityPayment, coefficientOfVariation, mean, monthsBetween } from "./finance";
import type { AnalysisInput, MetricValue, Metrics, Source, Sourced } from "./types";

const v = (
  value: number | null,
  formula: string,
  sources: Source[] = [],
  note?: string,
): MetricValue => ({
  value: value === null || !Number.isFinite(value) ? null : value,
  formula,
  sources,
  ...(note ? { note } : {}),
});
const src = (...xs: (Sourced | undefined)[]) =>
  xs.filter((x): x is Sourced => !!x).map((x) => x.source);

function statementFlows(input: AnalysisInput) {
  const s = input.statements;
  const inflows = s.map((x) => x.inflow?.value).filter((x): x is number => x !== undefined);
  const outflows = s.map((x) => x.outflow?.value).filter((x): x is number => x !== undefined);
  const payments = s.map((x) => x.loanPayments?.value).filter((x): x is number => x !== undefined);
  const balances = s
    .map((x) =>
      x.average
        ? x.average.value
        : x.opening && x.closing
          ? (x.opening.value + x.closing.value) / 2
          : x.closing?.value,
    )
    .filter((x): x is number => x !== undefined);
  const sources = s.flatMap((x) =>
    src(x.inflow, x.outflow, x.average, x.opening, x.closing, x.loanPayments),
  );
  return { inflows, outflows, payments, balances, sources };
}

/** EBITDA nebo její náhrada (OSVČ, případně z výpisů). Deterministicky, s popisem postupu. */
function ebitda(input: AnalysisInput, cfg: AnalysisConfig): MetricValue {
  const y = input.years[0];
  const living = cfg.osvcLivingCostsMonthly * 12;
  if (y && !input.entity.isNaturalPerson) {
    if (y.operatingProfit) {
      const dep = y.depreciation?.value ?? 0;
      return v(
        y.operatingProfit.value + dep,
        y.depreciation
          ? "Provozní výsledek hospodaření + odpisy"
          : "Provozní výsledek hospodaření (odpisy chybí – konzervativně bez nich)",
        src(y.operatingProfit, y.depreciation),
      );
    }
    if (y.profitBeforeTax) {
      return v(
        y.profitBeforeTax.value + (y.interestExpense?.value ?? 0) + (y.depreciation?.value ?? 0),
        "Výsledek hospodaření před zdaněním + nákladové úroky + odpisy",
        src(y.profitBeforeTax, y.interestExpense, y.depreciation),
      );
    }
  }
  if (y && input.entity.isNaturalPerson && y.taxBase) {
    return v(
      y.taxBase.value + (y.depreciation?.value ?? 0) - living,
      `Náhrada EBITDA u OSVČ: základ daně${y.depreciation ? " + odpisy" : ""} − životní náklady (12 × ${formatCzk(cfg.osvcLivingCostsMonthly)})`,
      src(y.taxBase, y.depreciation),
    );
  }
  const f = statementFlows(input);
  if (f.inflows.length && f.outflows.length) {
    const monthlyNet =
      mean(f.inflows) - mean(f.outflows) + (f.payments.length ? mean(f.payments) : 0);
    const deduct = input.entity.isNaturalPerson ? living : 0;
    return v(
      monthlyNet * 12 - deduct,
      `Odhad z výpisů: (průměrné příjmy − výdaje + splátky úvěrů) × 12${input.entity.isNaturalPerson ? ` − životní náklady (12 × ${formatCzk(cfg.osvcLivingCostsMonthly)})` : ""}`,
      f.sources,
      "Jen z výpisů – méně přesné než z výkazů nebo přiznání.",
    );
  }
  return v(null, "Chybí výkaz zisku a ztráty, daňové přiznání i výpisy");
}

export function computeMetrics(input: AnalysisInput, cfg: AnalysisConfig): Metrics {
  const [y0, y1] = input.years;
  const flows = statementFlows(input);

  const revenue: MetricValue = y0?.revenue
    ? v(y0.revenue.value, `Tržby / příjmy za ${y0.period}`, src(y0.revenue))
    : flows.inflows.length
      ? v(
          mean(flows.inflows) * 12,
          "Průměrné měsíční příjmy na účtu × 12",
          flows.sources,
          "Odhad z výpisů.",
        )
      : v(null, "Chybí tržby");

  const e = ebitda(input, cfg);
  const ebitdaMargin = v(
    e.value !== null && revenue.value ? e.value / revenue.value : null,
    "EBITDA ÷ tržby",
    [...e.sources, ...revenue.sources],
  );
  const revenueTrend = v(
    y0?.revenue && y1?.revenue && y1.revenue.value > 0
      ? (y0.revenue.value - y1.revenue.value) / y1.revenue.value
      : null,
    y0 && y1
      ? `(Tržby ${y0.period} − tržby ${y1.period}) ÷ tržby ${y1.period}`
      : "Potřebujeme tržby za dva roky",
    src(y0?.revenue, y1?.revenue),
  );

  const b = input.balance;
  const candidates = [b?.bankDebt, input.debts.outstanding].filter((x): x is Sourced => !!x);
  const debt: MetricValue = candidates.length
    ? v(
        Math.max(...candidates.map((c) => c.value)),
        "Úvěry z rozvahy nebo z přehledu úvěrů (vyšší z nich)",
        candidates.map((c) => c.source),
      )
    : input.debts.declaredNone
      ? v(0, "Uvedli jste, že úvěry ani leasingy nemáte", [
          { label: "Vaše prohlášení v seznamu dokumentů" },
        ])
      : v(null, "Chybí rozvaha i přehled úvěrů");

  const debtToEbitda = v(
    debt.value !== null && e.value !== null && e.value > 0 ? debt.value / e.value : null,
    "Dluhy ÷ EBITDA",
    [...debt.sources, ...e.sources],
    e.value !== null && e.value <= 0 ? "EBITDA není kladná – poměr nejde spočítat." : undefined,
  );
  const equityRatio = v(
    b?.equity && b.totalAssets && b.totalAssets.value > 0
      ? b.equity.value / b.totalAssets.value
      : null,
    "Vlastní kapitál ÷ aktiva celkem",
    src(b?.equity, b?.totalAssets),
  );
  const leverage = v(
    b?.liabilities && b.totalAssets && b.totalAssets.value > 0
      ? b.liabilities.value / b.totalAssets.value
      : null,
    "Cizí zdroje ÷ aktiva celkem",
    src(b?.liabilities, b?.totalAssets),
  );

  const existingMonthlyPayments: MetricValue = input.debts.monthlyPayments
    ? v(
        input.debts.monthlyPayments.value,
        "Měsíční splátky z přehledu úvěrů",
        src(input.debts.monthlyPayments),
      )
    : flows.payments.length
      ? v(mean(flows.payments), "Průměrné splátky úvěrů na výpisech", flows.sources)
      : input.debts.declaredNone || debt.value === 0
        ? v(0, "Bez stávajících úvěrů", debt.sources)
        : v(null, "Chybí přehled úvěrů nebo splátky na výpisech");

  const existingAnnual = (existingMonthlyPayments.value ?? 0) * 12;
  const dscr = v(
    e.value !== null && existingAnnual > 0 ? e.value / existingAnnual : null,
    "EBITDA ÷ roční splátky stávajících úvěrů",
    [...e.sources, ...existingMonthlyPayments.sources],
    existingAnnual === 0 ? "Bez stávajících splátek." : undefined,
  );

  const purposeRule = input.request.purpose ? cfg.purposes[input.request.purpose] : undefined;
  const term = purposeRule?.defaultTermMonths ?? 60;
  const newMonthly = input.request.amount
    ? annuityPayment(input.request.amount, cfg.assumedAnnualRate, term)
    : 0;
  const totalAnnual = existingAnnual + newMonthly * 12;
  const dscrWithRequest = v(
    e.value !== null && totalAnnual > 0 ? e.value / totalAnnual : null,
    `EBITDA ÷ roční splátky všech úvěrů včetně požadovaného (${term} měsíců, kalkulační sazba ${(cfg.assumedAnnualRate * 100).toLocaleString("cs-CZ")} %)`,
    [...e.sources, ...existingMonthlyPayments.sources],
    existingMonthlyPayments.value === null && newMonthly > 0
      ? "Stávající splátky neznáme – počítáme jen s novým úvěrem."
      : undefined,
  );

  const liquidityMonths = v(
    flows.balances.length && flows.outflows.length && mean(flows.outflows) > 0
      ? mean(flows.balances) / mean(flows.outflows)
      : null,
    "Průměrný zůstatek na účtu ÷ průměrné měsíční výdaje",
    flows.sources,
  );
  const inflowVolatility = v(
    coefficientOfVariation(flows.inflows),
    "Kolísání měsíčních příjmů (směrodatná odchylka ÷ průměr)",
    flows.sources,
  );
  const historyMonths = v(
    input.entity.foundedOn ? monthsBetween(input.entity.foundedOn, input.asOf) : null,
    "Měsíce od vzniku firmy",
    input.entity.foundedOn ? [{ label: "Registr (ARES)" }] : [],
  );

  const checks: boolean[] = [
    revenue.value !== null,
    e.value !== null,
    debt.value !== null,
    input.statements.length > 0,
  ];
  if (input.entity.taxRegime !== "pausalni_dan")
    checks.push(input.years.filter((y) => y.revenue).length >= 2);
  if (!input.entity.isNaturalPerson) checks.push(!!(b?.equity && b.totalAssets));
  const dataCompleteness = v(
    checks.filter(Boolean).length / checks.length,
    "Podíl klíčových údajů, které máme potvrzené",
    [],
  );

  const flag = (x: boolean | null) => (x === null ? null : x ? 1 : 0);
  const price = input.investment?.priceWithoutVat ?? input.investment?.priceWithVat;
  return {
    revenue,
    ebitda: e,
    ebitdaMargin,
    revenueTrend,
    debt,
    debtToEbitda,
    equityRatio,
    leverage,
    existingMonthlyPayments,
    dscr,
    dscrWithRequest,
    liquidityMonths,
    inflowVolatility,
    historyMonths,
    dataCompleteness,
    isNaturalPerson: v(input.entity.isNaturalPerson ? 1 : 0, "Právní forma", [
      { label: "Registr (ARES)" },
    ]),
    insolvency: v(flag(input.entity.insolvency), "Insolvenční rejstřík", [
      { label: "Insolvenční rejstřík" },
    ]),
    unreliableVatPayer: v(flag(input.entity.unreliableVatPayer), "Registr plátců DPH", [
      { label: "Registr plátců DPH" },
    ]),
    requestedAmount: v(input.request.amount, "Požadovaná částka", [
      { label: "Vaše zadání v kroku Účel" },
    ]),
    investmentPrice: v(price?.value ?? null, "Cena investice z nabídky / faktury", src(price)),
  };
}
