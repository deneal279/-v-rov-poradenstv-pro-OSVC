import { defaultCalculatorConfig, type CalculatorConfig } from "./config";

/** Měsíční anuitní splátka jistiny za n měsíců. */
export function annuityPayment(principal: number, annualRate: number, months: number) {
  if (principal <= 0 || months <= 0) return 0;
  const r = annualRate / 12;
  if (r === 0) return principal / months;
  return (principal * r) / (1 - (1 + r) ** -months);
}

export type SimulationVerdict = "komfortni" | "napjate" | "riskantni";

export type SimulationInput = {
  amount: number;
  termMonths: number;
  /** Roční zisk, ze kterého se splácí (po zpřesnění). */
  annualCashProfit: number;
  existingMonthlyPayments: number;
};

export type SimulationResult = {
  /** Splátka při nižší, předpokládané a vyšší sazbě (Kč měsíčně, zaokrouhleno). */
  payment: { low: number; mid: number; high: number };
  rates: { low: number; mid: number; high: number };
  /** Celkem zaplacené úroky při předpokládané sazbě. */
  totalInterest: number;
  /** Krytí všech splátek ziskem (DSCR) při předpokládané sazbě – stejně jako odhad výše. */
  dscr: number | null;
  verdict: SimulationVerdict;
  /** Kolik měsíčně zbude ze zisku po všech splátkách (při předpokládané sazbě). */
  monthlyBuffer: number;
};

/**
 * „Co kdyby“ – deterministický přepočet splátky a krytí. Krytí hodnotíme při stejné
 * předpokládané sazbě jako odhad výše, rozpětí sazeb ukazujeme u splátky. Není to nabídka: sazby jsou orientační předpoklad z konfigurace.
 */
export function simulateLoan(
  input: SimulationInput,
  config: CalculatorConfig = defaultCalculatorConfig,
): SimulationResult {
  const rates = {
    low: config.simulatorRates.low,
    mid: config.assumedAnnualRate,
    high: config.simulatorRates.high,
  };
  const pay = (rate: number) => annuityPayment(input.amount, rate, input.termMonths);
  const payment = {
    low: Math.round(pay(rates.low)),
    mid: Math.round(pay(rates.mid)),
    high: Math.round(pay(rates.high)),
  };
  const totalInterest = Math.max(0, Math.round(pay(rates.mid) * input.termMonths - input.amount));
  const monthlyDebt = input.existingMonthlyPayments + pay(rates.mid);
  const monthlyProfit = Math.max(0, input.annualCashProfit) / 12;
  const dscr = monthlyDebt > 0 ? monthlyProfit / monthlyDebt : null;
  const verdict: SimulationVerdict =
    dscr === null || dscr >= config.comfortDscr
      ? "komfortni"
      : dscr >= config.minDscr
        ? "napjate"
        : "riskantni";
  return {
    payment,
    rates,
    totalInterest,
    dscr,
    verdict,
    monthlyBuffer: Math.round(monthlyProfit - monthlyDebt),
  };
}

/** Nejvyšší částka, kterou při dané splatnosti unese zisk s minimálním krytím. */
export function maxAffordableAmount(
  input: Omit<SimulationInput, "amount">,
  config: CalculatorConfig = defaultCalculatorConfig,
) {
  const monthly =
    Math.max(0, input.annualCashProfit) / 12 / config.minDscr - input.existingMonthlyPayments;
  if (monthly <= 0) return 0;
  const r = config.assumedAnnualRate / 12;
  return Math.floor((monthly * (1 - (1 + r) ** -input.termMonths)) / r);
}
