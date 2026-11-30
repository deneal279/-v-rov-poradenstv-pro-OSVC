/**
 * Parametry orientační kalkulačky úvěru.
 *
 * ⚠️ Všechny hodnoty jsou výchozí odhady pro vývoj – [DOPLNIT s garantem]
 * (poradce / finanční skupina). Výpočet je deterministický: stejné vstupy + stejná
 * verze konfigurace = stejný výsledek. Při změně hodnot zvyšte `version`.
 */

export const LOAN_PURPOSES = [
  "provoz",
  "stroje",
  "vozidla",
  "nemovitost",
  "refinancovani",
  "jine",
  "osobni",
] as const;

export type LoanPurpose = (typeof LOAN_PURPOSES)[number];

export const purposeLabels: Record<LoanPurpose, string> = {
  provoz: "Provoz firmy (zásoby, mzdy, zakázky)",
  stroje: "Stroje a technologie",
  vozidla: "Firemní vozidla",
  nemovitost: "Nemovitost pro podnikání",
  refinancovani: "Refinancování stávajícího úvěru",
  jine: "Jiný podnikatelský účel",
  osobni: "Osobní potřeba (bydlení, rodinné auto…)",
};

export type CalculatorConfig = {
  version: string;
  /** Minimální krytí splátek ziskem (DSCR), se kterým počítáme. [DOPLNIT s garantem] */
  minDscr: number;
  /** Úroková sazba p. a. jen pro přepočet splátky na jistinu – NENÍ nabídka sazby. [DOPLNIT s garantem] */
  assumedAnnualRate: number;
  /** Typická splatnost podle účelu v měsících. [DOPLNIT s garantem] */
  termMonths: Record<Exclude<LoanPurpose, "osobni">, number>;
  /** Strop výše úvěru jako podíl ročního obratu podle účelu. [DOPLNIT s garantem] */
  turnoverCap: Record<Exclude<LoanPurpose, "osobni">, number>;
  /** Spodní a horní hranice rozpětí jako násobek odhadu. */
  rangeLowFactor: number;
  rangeHighFactor: number;
  /** Zaokrouhlení rozpětí dolů na celé … Kč. */
  roundingStep: number;
  /** Pod touto částkou úvěr hlásíme jako „zatím nereálný“. [DOPLNIT s garantem] */
  minLoanAmount: number;
  /** Strop kalkulačky (cílíme na malé firmy). [DOPLNIT s garantem] */
  maxLoanAmount: number;
  /** Váhy složek skóre (součet 100). [DOPLNIT s garantem] */
  weights: {
    profitability: number;
    debtService: number;
    capacity: number;
    size: number;
    completeness: number;
  };
  /** Marže (zisk / obrat), od které dáváme plné body. [DOPLNIT s garantem] */
  goodProfitMargin: number;
  /** Marže, pod kterou doporučujeme vysvětlit nízký zisk. */
  lowProfitMargin: number;
  /** DSCR stávajících splátek, od kterého dáváme plné body. */
  excellentDscr: number;
  /** Obrat, od kterého dáváme plné body za velikost. [DOPLNIT s garantem] */
  goodTurnover: number;
  /** Hranice úrovní skóre. */
  levels: { high: number; medium: number };
};

export const defaultCalculatorConfig: CalculatorConfig = {
  version: "2026-11-30.1",
  minDscr: 1.25,
  assumedAnnualRate: 0.075,
  termMonths: {
    provoz: 36,
    stroje: 60,
    vozidla: 60,
    nemovitost: 120,
    refinancovani: 84,
    jine: 48,
  },
  turnoverCap: {
    provoz: 0.25,
    stroje: 0.5,
    vozidla: 0.4,
    nemovitost: 1,
    refinancovani: 0.5,
    jine: 0.3,
  },
  rangeLowFactor: 0.7,
  rangeHighFactor: 1,
  roundingStep: 10_000,
  minLoanAmount: 100_000,
  maxLoanAmount: 15_000_000,
  weights: {
    profitability: 30,
    debtService: 30,
    capacity: 20,
    size: 10,
    completeness: 10,
  },
  goodProfitMargin: 0.1,
  lowProfitMargin: 0.04,
  excellentDscr: 2.5,
  goodTurnover: 3_000_000,
  levels: { high: 70, medium: 40 },
};
