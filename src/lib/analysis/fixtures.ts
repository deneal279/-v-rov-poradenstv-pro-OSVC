import type { AnalysisInput, Sourced } from "./types";

/**
 * Fiktivní firmy pro testy výpočtu (všechna čísla smyšlená).
 * Datum výpočtu je pevné, aby testy byly deterministické.
 */
export const AS_OF = "2026-11-30";
const s = (value: number, label: string): Sourced => ({ value, source: { label } });

const base = (overrides: Partial<AnalysisInput>): AnalysisInput => ({
  entity: {
    name: "",
    isNaturalPerson: false,
    taxRegime: "ucetnictvi",
    foundedOn: "2015-01-01",
    insolvency: false,
    unreliableVatPayer: false,
  },
  request: { purpose: "provoz", amount: 500_000 },
  asOf: AS_OF,
  years: [],
  balance: null,
  debts: { declaredNone: false },
  statements: [],
  investment: null,
  ...overrides,
});

/** 1. Zdravá s.r.o. – roste, nízký dluh, investice do stroje. */
export const healthy = base({
  entity: {
    name: "Zdravá dílna s.r.o.",
    isNaturalPerson: false,
    taxRegime: "ucetnictvi",
    foundedOn: "2015-04-01",
    insolvency: false,
    unreliableVatPayer: false,
  },
  request: { purpose: "stroje", amount: 1_500_000 },
  years: [
    {
      period: "2025",
      revenue: s(9_600_000, "Výsledovka 2025"),
      operatingProfit: s(1_190_000, "Výsledovka 2025"),
      depreciation: s(640_000, "Výsledovka 2025"),
      interestExpense: s(90_000, "Výsledovka 2025"),
    },
    {
      period: "2024",
      revenue: s(8_900_000, "Výsledovka 2024"),
      operatingProfit: s(1_020_000, "Výsledovka 2024"),
    },
  ],
  balance: {
    period: "2025",
    totalAssets: s(6_950_000, "Rozvaha 2025"),
    equity: s(2_740_000, "Rozvaha 2025"),
    liabilities: s(4_210_000, "Rozvaha 2025"),
    bankDebt: s(1_650_000, "Rozvaha 2025"),
    cash: s(910_000, "Rozvaha 2025"),
  },
  debts: {
    outstanding: s(1_430_000, "Přehled úvěrů"),
    monthlyPayments: s(38_400, "Přehled úvěrů"),
    declaredNone: false,
  },
  statements: [
    {
      period: "11/2026",
      average: s(1_120_000, "Výpis 11/2026"),
      inflow: s(830_000, "Výpis 11/2026"),
      outflow: s(760_000, "Výpis 11/2026"),
    },
    {
      period: "10/2026",
      average: s(1_050_000, "Výpis 10/2026"),
      inflow: s(790_000, "Výpis 10/2026"),
      outflow: s(740_000, "Výpis 10/2026"),
    },
  ],
  investment: { priceWithoutVat: s(1_800_000, "Nabídka stroje") },
});

/** 2. Zadlužená s.r.o. – klesající tržby, vysoké splátky, tenký kapitál. */
export const indebted = base({
  entity: {
    name: "Zadlužená stavební s.r.o.",
    isNaturalPerson: false,
    taxRegime: "ucetnictvi",
    foundedOn: "2012-06-01",
    insolvency: false,
    unreliableVatPayer: false,
  },
  request: { purpose: "provoz", amount: 1_000_000 },
  years: [
    {
      period: "2025",
      revenue: s(12_000_000, "Výsledovka 2025"),
      operatingProfit: s(500_000, "Výsledovka 2025"),
      depreciation: s(400_000, "Výsledovka 2025"),
    },
    { period: "2024", revenue: s(13_500_000, "Výsledovka 2024") },
  ],
  balance: {
    period: "2025",
    totalAssets: s(9_000_000, "Rozvaha 2025"),
    equity: s(500_000, "Rozvaha 2025"),
    liabilities: s(8_500_000, "Rozvaha 2025"),
    bankDebt: s(5_400_000, "Rozvaha 2025"),
  },
  debts: {
    outstanding: s(5_200_000, "Přehled úvěrů"),
    monthlyPayments: s(95_000, "Přehled úvěrů"),
    declaredNone: false,
  },
  statements: [
    {
      period: "11/2026",
      average: s(280_000, "Výpis 11/2026"),
      inflow: s(1_000_000, "Výpis 11/2026"),
      outflow: s(980_000, "Výpis 11/2026"),
    },
    {
      period: "10/2026",
      average: s(310_000, "Výpis 10/2026"),
      inflow: s(1_020_000, "Výpis 10/2026"),
      outflow: s(1_000_000, "Výpis 10/2026"),
    },
  ],
});

/** 3. Začínající OSVČ v paušální dani – 8 měsíců, jen výpisy, chce auto. */
export const startupOsvc = base({
  entity: {
    name: "Petra Začínající",
    isNaturalPerson: true,
    taxRegime: "pausalni_dan",
    foundedOn: "2026-03-15",
    insolvency: false,
    unreliableVatPayer: false,
  },
  request: { purpose: "vozidla", amount: 400_000 },
  debts: { declaredNone: true },
  statements: [
    {
      period: "11/2026",
      average: s(45_000, "Výpis 11/2026"),
      inflow: s(95_000, "Výpis 11/2026"),
      outflow: s(60_000, "Výpis 11/2026"),
    },
    {
      period: "10/2026",
      average: s(48_000, "Výpis 10/2026"),
      inflow: s(110_000, "Výpis 10/2026"),
      outflow: s(70_000, "Výpis 10/2026"),
    },
    {
      period: "9/2026",
      average: s(42_000, "Výpis 9/2026"),
      inflow: s(102_000, "Výpis 9/2026"),
      outflow: s(64_000, "Výpis 9/2026"),
    },
  ],
});

/** 4. Sezónní firma (zahradnictví) – zdravá čísla, příjmy silně kolísají. */
export const seasonal = base({
  entity: {
    name: "Sezónní zahrady s.r.o.",
    isNaturalPerson: false,
    taxRegime: "ucetnictvi",
    foundedOn: "2016-02-01",
    insolvency: false,
    unreliableVatPayer: false,
  },
  request: { purpose: "provoz", amount: 600_000 },
  years: [
    {
      period: "2025",
      revenue: s(6_200_000, "Výsledovka 2025"),
      operatingProfit: s(700_000, "Výsledovka 2025"),
      depreciation: s(250_000, "Výsledovka 2025"),
    },
    { period: "2024", revenue: s(6_000_000, "Výsledovka 2024") },
  ],
  balance: {
    period: "2025",
    totalAssets: s(4_000_000, "Rozvaha 2025"),
    equity: s(1_600_000, "Rozvaha 2025"),
    liabilities: s(2_400_000, "Rozvaha 2025"),
    bankDebt: s(800_000, "Rozvaha 2025"),
  },
  debts: {
    outstanding: s(800_000, "Přehled úvěrů"),
    monthlyPayments: s(20_000, "Přehled úvěrů"),
    declaredNone: false,
  },
  statements: [
    {
      period: "11/2026",
      average: s(220_000, "Výpis 11/2026"),
      inflow: s(180_000, "Výpis 11/2026"),
      outflow: s(470_000, "Výpis 11/2026"),
    },
    {
      period: "10/2026",
      average: s(260_000, "Výpis 10/2026"),
      inflow: s(210_000, "Výpis 10/2026"),
      outflow: s(480_000, "Výpis 10/2026"),
    },
    {
      period: "7/2026",
      average: s(380_000, "Výpis 7/2026"),
      inflow: s(950_000, "Výpis 7/2026"),
      outflow: s(500_000, "Výpis 7/2026"),
    },
    {
      period: "6/2026",
      average: s(340_000, "Výpis 6/2026"),
      inflow: s(1_200_000, "Výpis 6/2026"),
      outflow: s(520_000, "Výpis 6/2026"),
    },
  ],
});

/** 5. Firma v insolvenci – čísla by jinak vypadala dobře. */
export const insolvent = base({
  ...healthy,
  entity: { ...healthy.entity, name: "Insolvenční s.r.o.", insolvency: true },
});
