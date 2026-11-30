/** Vstup výpočtu – jen hodnoty POTVRZENÉ uživatelem (pohled confirmed_values) + údaje z registru. */

export type Source = { label: string; documentId?: string | null; page?: number | null };
/** Číslo se zdrojem (princip 4: u každého odvozeného čísla ukázat, odkud je). */
export type Sourced = { value: number; source: Source };

export type YearFinancials = {
  /** Rok, např. „2025“. */
  period: string;
  revenue?: Sourced;
  operatingProfit?: Sourced;
  profitBeforeTax?: Sourced;
  depreciation?: Sourced;
  interestExpense?: Sourced;
  /** Základ daně (OSVČ: dílčí základ § 7). */
  taxBase?: Sourced;
};

export type Statement = {
  /** Období, např. „10/2026“. */
  period: string;
  opening?: Sourced;
  closing?: Sourced;
  average?: Sourced;
  inflow?: Sourced;
  outflow?: Sourced;
  loanPayments?: Sourced;
};

export type AnalysisInput = {
  entity: {
    name: string;
    isNaturalPerson: boolean;
    /** ucetnictvi | danova_evidence | pausalni_vydaje | pausalni_dan | nevim | null */
    taxRegime: string | null;
    foundedOn: string | null;
    insolvency: boolean | null;
    unreliableVatPayer: boolean | null;
  };
  request: { purpose: string | null; amount: number | null };
  /** Datum výpočtu (ISO) – kvůli délce podnikání; předává se, aby výpočet byl deterministický. */
  asOf: string;
  /** Nejnovější rok první. */
  years: YearFinancials[];
  balance: {
    period: string | null;
    totalAssets?: Sourced;
    equity?: Sourced;
    liabilities?: Sourced;
    bankDebt?: Sourced;
    cash?: Sourced;
  } | null;
  debts: {
    outstanding?: Sourced;
    monthlyPayments?: Sourced;
    count?: Sourced;
    /** Uživatel označil, že žádné úvěry ani leasingy nemá. */
    declaredNone: boolean;
  };
  statements: Statement[];
  investment: { priceWithVat?: Sourced; priceWithoutVat?: Sourced } | null;
};

export type MetricValue = {
  value: number | null;
  /** Jak se číslo spočítalo – pro detail výpočtu. */
  formula: string;
  sources: Source[];
  note?: string;
};

export type Metrics = Record<
  | "revenue"
  | "ebitda"
  | "ebitdaMargin"
  | "revenueTrend"
  | "debt"
  | "debtToEbitda"
  | "equityRatio"
  | "leverage"
  | "existingMonthlyPayments"
  | "dscr"
  | "dscrWithRequest"
  | "liquidityMonths"
  | "inflowVolatility"
  | "historyMonths"
  | "dataCompleteness"
  | "isNaturalPerson"
  | "insolvency"
  | "unreliableVatPayer"
  | "requestedAmount"
  | "investmentPrice",
  MetricValue
>;
