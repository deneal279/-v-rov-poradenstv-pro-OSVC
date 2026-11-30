import { z } from "zod";

/**
 * Konfigurace výpočtu připravenosti (tabulka `bank_rules`, upravuje admin).
 * ⚠️ Všechny výchozí hodnoty jsou NÁVRH pro vývoj – [DOPLNIT s garantem].
 * Výpočet je deterministický: stejné vstupy + stejná verze pravidel = stejný výsledek.
 */

export const METRIC_KEYS = [
  "revenue",
  "ebitda",
  "ebitdaMargin",
  "revenueTrend",
  "debt",
  "debtToEbitda",
  "equityRatio",
  "leverage",
  "existingMonthlyPayments",
  "dscr",
  "dscrWithRequest",
  "liquidityMonths",
  "inflowVolatility",
  "historyMonths",
  "dataCompleteness",
  "isNaturalPerson",
  "insolvency",
  "unreliableVatPayer",
  "requestedAmount",
  "investmentPrice",
] as const;
export type MetricKey = (typeof METRIC_KEYS)[number];

const condition = z.object({
  metric: z.enum(METRIC_KEYS),
  op: z.enum(["gt", "gte", "lt", "lte", "eq"]),
  value: z.number(),
});
export type Condition = z.infer<typeof condition>;

const criterion = z.object({
  key: z.string().min(1),
  label: z.string().min(1),
  metric: z.enum(METRIC_KEYS),
  weight: z.number().min(0).max(100),
  /** Lineárně mezi „bad“ (0 bodů) a „good“ (plné body). Když bad > good, platí „čím méně, tím lépe“. */
  bad: z.number(),
  good: z.number(),
  /** Co dělat, když hodnota chybí: vynechat z váženého průměru, nebo počítat 0 bodů. */
  ifMissing: z.enum(["skip", "zero", "full"]),
  /** Vysvětlení kritéria pro laika. */
  explain: z.string().min(1),
  /** Akce „Co zlepšit“, když kritérium neprojde naplno. Zástupné znaky {…} doplní kód. */
  improve: z.string().min(1),
  /** Akce, když hodnota chybí. */
  missing: z.string().min(1),
  /** Pochvala do karty „Co je dobře“. */
  strength: z.string().min(1),
});
export type Criterion = z.infer<typeof criterion>;

const knockout = z.object({
  key: z.string().min(1),
  label: z.string().min(1),
  when: z.array(condition).min(1),
  /** Strop skóre při splnění podmínky. */
  scoreCap: z.number().min(0).max(100),
  /** true = rozpětí úvěru se nezobrazí (jen poradce). */
  blocksEstimate: z.boolean(),
  message: z.string().min(1),
  action: z.string().min(1),
});

const product = z.object({
  code: z.string().min(1),
  label: z.string().min(1),
  description: z.string().min(1),
  purposes: z.array(z.string()).min(1),
  /** Všechny podmínky musí platit (chybějící hodnota = neplatí). */
  all: z.array(condition),
  /** Aspoň jedna musí platit (prázdné = bez omezení). */
  any: z.array(condition),
  reason: z.string().min(1),
  priority: z.number().int(),
});
export type FinancingProduct = z.infer<typeof product>;

const purposeRule = z.object({
  defaultTermMonths: z.number().int().min(6).max(360),
  maxTermMonths: z.number().int().min(6).max(360),
  /** Strop jako podíl ročního obratu (provozní financování), null = bez stropu. */
  turnoverCap: z.number().min(0).max(5).nullable(),
  /** Strop jako podíl ceny investice (zbytek je vlastní zdroj), null = bez stropu. */
  maxFinancingShare: z.number().min(0).max(1).nullable(),
});

export const analysisConfigSchema = z
  .object({
    /** Kalkulační sazba p. a. – jen pro přepočet splátky na jistinu, NENÍ nabídka. */
    assumedAnnualRate: z.number().min(0).max(0.5),
    /** Přirážka k sazbě pro konzervativní (spodní) hranici rozpětí. */
    stressRateAdd: z.number().min(0).max(0.2),
    /** Cílové krytí splátek (horní hranice) a konzervativní (spodní hranice). */
    targetDscr: z.number().min(1).max(5),
    conservativeDscr: z.number().min(1).max(5),
    /** Strop celkového dluhu jako násobek EBITDA. */
    maxDebtToEbitda: z.number().min(0.5).max(15),
    /** Životní náklady OSVČ měsíčně, odečtou se od náhrady EBITDA. */
    osvcLivingCostsMonthly: z.number().min(0),
    /** Splatnosti, pro které ukazujeme rozpětí (měsíce). */
    termsMonths: z.array(z.number().int().min(6).max(360)).min(1),
    roundingStep: z.number().int().min(1),
    minLoanAmount: z.number().min(0),
    maxLoanAmount: z.number().min(0),
    /** Pod tímto podílem vyhodnocené váhy hlásíme „málo dat“. */
    minEvaluatedWeightShare: z.number().min(0).max(1),
    purposes: z.record(z.string(), purposeRule),
    criteria: z.array(criterion).min(1),
    knockouts: z.array(knockout),
    bands: z
      .array(z.object({ min: z.number().min(0).max(100), label: z.string(), headline: z.string() }))
      .min(1),
    products: z.array(product),
    /** Slova, která AI vysvětlení nesmí obsahovat (názvy bank, sliby). */
    forbiddenTerms: z.array(z.string()),
  })
  .superRefine((cfg, ctx) => {
    const sum = cfg.criteria.reduce((s, c) => s + c.weight, 0);
    if (Math.abs(sum - 100) > 0.001)
      ctx.addIssue({
        code: "custom",
        path: ["criteria"],
        message: `Součet vah musí být 100 (je ${sum}).`,
      });
    if (cfg.conservativeDscr < cfg.targetDscr)
      ctx.addIssue({
        code: "custom",
        path: ["conservativeDscr"],
        message: "Konzervativní DSCR musí být ≥ cílové.",
      });
    const keys = new Set<string>();
    for (const c of cfg.criteria) {
      if (keys.has(c.key))
        ctx.addIssue({
          code: "custom",
          path: ["criteria"],
          message: `Duplicitní kritérium ${c.key}.`,
        });
      keys.add(c.key);
      if (c.bad === c.good)
        ctx.addIssue({
          code: "custom",
          path: ["criteria"],
          message: `${c.key}: bad a good se nesmí rovnat.`,
        });
    }
  });
export type AnalysisConfig = z.infer<typeof analysisConfigSchema>;

const ALL_BUSINESS = ["provoz", "stroje", "vozidla", "nemovitost", "refinancovani", "jine"];

/** Výchozí pravidla. [DOPLNIT s garantem] – každá hodnota. */
export const DEFAULT_ANALYSIS_CONFIG: AnalysisConfig = {
  assumedAnnualRate: 0.075,
  stressRateAdd: 0.02,
  targetDscr: 1.3,
  conservativeDscr: 1.5,
  maxDebtToEbitda: 4,
  osvcLivingCostsMonthly: 15_000,
  termsMonths: [12, 36, 60, 84, 120],
  roundingStep: 10_000,
  minLoanAmount: 50_000,
  maxLoanAmount: 30_000_000,
  minEvaluatedWeightShare: 0.5,
  purposes: {
    provoz: { defaultTermMonths: 36, maxTermMonths: 60, turnoverCap: 0.3, maxFinancingShare: null },
    stroje: { defaultTermMonths: 60, maxTermMonths: 84, turnoverCap: null, maxFinancingShare: 0.9 },
    vozidla: {
      defaultTermMonths: 60,
      maxTermMonths: 72,
      turnoverCap: null,
      maxFinancingShare: 0.9,
    },
    nemovitost: {
      defaultTermMonths: 120,
      maxTermMonths: 240,
      turnoverCap: null,
      maxFinancingShare: 0.8,
    },
    refinancovani: {
      defaultTermMonths: 60,
      maxTermMonths: 120,
      turnoverCap: null,
      maxFinancingShare: null,
    },
    jine: { defaultTermMonths: 60, maxTermMonths: 84, turnoverCap: 0.5, maxFinancingShare: null },
  },
  criteria: [
    {
      key: "dscr",
      label: "Schopnost splácet (DSCR)",
      metric: "dscrWithRequest",
      weight: 25,
      bad: 1.0,
      good: 2.0,
      ifMissing: "skip",
      explain:
        "Kolikrát provozní zisk pokryje roční splátky všech úvěrů včetně nového. Banky obvykle chtějí aspoň 1,2–1,3.",
      improve:
        "Zvažte nižší částku (do {maxAmount}) nebo delší splatnost, ať splátky pokryje zisk s rezervou.",
      missing:
        "Doplňte výkaz zisku a ztráty nebo daňové přiznání, ať můžeme spočítat, kolik zvládnete splácet.",
      strength: "Zisk s rezervou pokryje splátky.",
    },
    {
      key: "debt_to_ebitda",
      label: "Dluh vůči zisku",
      metric: "debtToEbitda",
      weight: 20,
      bad: 5,
      good: 2,
      ifMissing: "skip",
      explain: "Za kolik let by firma splatila dluhy ze svého provozního zisku. Méně je lépe.",
      improve:
        "Snižte zadlužení – např. doplaťte drahé menší úvěry nebo leasingy, než požádáte o nový.",
      missing: "Nahrajte rozvahu nebo přehled úvěrů a leasingů (nebo označte, že žádné nemáte).",
      strength: "Dluhy jsou vůči zisku nízké.",
    },
    {
      key: "equity_ratio",
      label: "Vlastní kapitál",
      metric: "equityRatio",
      weight: 10,
      bad: 0.05,
      good: 0.3,
      ifMissing: "skip",
      explain: "Jaká část majetku firmy je financována z vlastních peněz, ne z dluhů.",
      improve: "Nechte zisk ve firmě (nevyplácejte podíly), případně navyšte vlastní kapitál.",
      missing: "Nahrajte rozvahu za poslední rok.",
      strength: "Firma má solidní vlastní kapitál.",
    },
    {
      key: "revenue_trend",
      label: "Vývoj tržeb",
      metric: "revenueTrend",
      weight: 10,
      bad: -0.15,
      good: 0.05,
      ifMissing: "skip",
      explain: "Meziroční změna tržeb. Banky chtějí vidět stabilitu nebo růst.",
      improve:
        "Připravte vysvětlení poklesu tržeb (jednorázová událost, nové zakázky) a průběžné výsledky za letošek.",
      missing: "Nahrajte výkazy nebo daňová přiznání za dva poslední roky, ať je vidět vývoj.",
      strength: "Tržby rostou nebo jsou stabilní.",
    },
    {
      key: "ebitda_margin",
      label: "Ziskovost",
      metric: "ebitdaMargin",
      weight: 10,
      bad: 0,
      good: 0.12,
      ifMissing: "skip",
      explain: "Kolik z každé koruny tržeb zůstane jako provozní zisk (EBITDA).",
      improve:
        "Připravte vysvětlení nízkého zisku (investice, jednorázové náklady) – poradce ho přiloží k žádosti.",
      missing: "Doplňte výkaz zisku a ztráty nebo daňové přiznání.",
      strength: "Firma je zdravě zisková.",
    },
    {
      key: "liquidity",
      label: "Rezerva na účtu",
      metric: "liquidityMonths",
      weight: 10,
      bad: 0.25,
      good: 1.5,
      ifMissing: "skip",
      explain: "Na kolik měsíců běžných výdajů vystačí průměrný zůstatek na účtu.",
      improve: "Držte na účtu vyšší rezervu, ideálně aspoň jeden měsíc výdajů.",
      missing: "Nahrajte výpisy z podnikatelského účtu za posledních 6 měsíců.",
      strength: "Na účtu držíte rozumnou rezervu.",
    },
    {
      key: "history",
      label: "Délka podnikání",
      metric: "historyMonths",
      weight: 10,
      bad: 12,
      good: 36,
      ifMissing: "skip",
      explain: "Jak dlouho podnikáte. Kratší historie je pro banky větší riziko.",
      improve:
        "Se zárukou NRB nebo leasingem se dá financovat i kratší historie – poradce pomůže vybrat.",
      missing: "Doplňte datum vzniku firmy v profilu.",
      strength: "Máte za sebou dostatečně dlouhou historii.",
    },
    {
      key: "completeness",
      label: "Úplnost podkladů",
      metric: "dataCompleteness",
      weight: 5,
      bad: 0.4,
      good: 1,
      ifMissing: "zero",
      explain: "Kolik z klíčových údajů máme potvrzených z dokumentů.",
      improve: "Doplňte chybějící dokumenty ze seznamu – odhad bude přesnější.",
      missing: "Doplňte dokumenty ze seznamu.",
      strength: "Podklady jsou kompletní.",
    },
  ],
  knockouts: [
    {
      key: "insolvence",
      label: "Insolvence",
      when: [{ metric: "insolvency", op: "eq", value: 1 }],
      scoreCap: 0,
      blocksEstimate: true,
      message:
        "Firma je vedená v insolvenčním rejstříku. V takové situaci banky běžný úvěr neposkytují.",
      action: "Situaci s vámi individuálně probere poradce.",
    },
    {
      key: "ztrata",
      label: "Provozní ztráta",
      when: [{ metric: "ebitda", op: "lte", value: 0 }],
      scoreCap: 30,
      blocksEstimate: true,
      message:
        "Podle potvrzených čísel je provozní výsledek záporný, splátky zatím nemá z čeho platit.",
      action:
        "Připravte vysvětlení ztráty a výhled; zvažte financování se zajištěním (leasing, záruka).",
    },
    {
      key: "zaporny_kapital",
      label: "Záporný vlastní kapitál",
      when: [{ metric: "equityRatio", op: "lt", value: 0 }],
      scoreCap: 40,
      blocksEstimate: false,
      message: "Vlastní kapitál je záporný – dluhy převyšují majetek.",
      action: "Proberte s poradcem posílení kapitálu (např. vklad společníka) před žádostí.",
    },
    {
      key: "kratka_historie",
      label: "Podnikání kratší než rok",
      when: [{ metric: "historyMonths", op: "lt", value: 12 }],
      scoreCap: 55,
      blocksEstimate: false,
      message:
        "Podnikáte kratší dobu než rok. Běžný bankovní úvěr obvykle vyžaduje aspoň jedno daňové přiznání.",
      action:
        "Zvažte leasing nebo úvěr se zárukou NRB; po podání prvního přiznání se možnosti rozšíří.",
    },
    {
      key: "nespolehlivy_platce",
      label: "Nespolehlivý plátce DPH",
      when: [{ metric: "unreliableVatPayer", op: "eq", value: 1 }],
      scoreCap: 50,
      blocksEstimate: false,
      message: "Firma je vedená jako nespolehlivý plátce DPH, banky to zpravidla zkoumají.",
      action: "Vyřešte status u finančního úřadu a mějte k tomu potvrzení.",
    },
  ],
  bands: [
    { min: 80, label: "Výborně připraveno", headline: "Vaše firma je na úvěr dobře připravená." },
    {
      min: 60,
      label: "Dobře připraveno",
      headline: "Na úvěr jste připravení, pár věcí ještě pomůže.",
    },
    {
      min: 40,
      label: "Téměř připraveno",
      headline: "Úvěr je reálný, ale banka se bude ptát na pár věcí.",
    },
    {
      min: 0,
      label: "Zatím chybí důležité věci",
      headline: "Na běžný úvěr to zatím nestačí – podívejte se, co zlepšit.",
    },
  ],
  products: [
    {
      code: "investicni_uver",
      label: "Investiční úvěr",
      description: "Úvěr na pořízení majetku, splácený pravidelně několik let.",
      purposes: ["stroje", "nemovitost", "refinancovani", "jine"],
      all: [{ metric: "ebitda", op: "gt", value: 0 }],
      any: [],
      reason: "Hodí se na dlouhodobou investici, splatnost odpovídá životnosti majetku.",
      priority: 10,
    },
    {
      code: "leasing",
      label: "Leasing",
      description: "Majetek financuje leasingová společnost, vy splácíte a používáte ho.",
      purposes: ["stroje", "vozidla"],
      all: [],
      any: [],
      reason:
        "Majetek sám slouží jako zajištění, takže stačí kratší historie i menší vlastní kapitál.",
      priority: 20,
    },
    {
      code: "provozni_uver",
      label: "Provozní úvěr",
      description: "Úvěr na zásoby, mzdy a zakázky, obvykle na 1–5 let.",
      purposes: ["provoz", "jine"],
      all: [{ metric: "ebitda", op: "gt", value: 0 }],
      any: [],
      reason: "Odpovídá účelu – financování běžného provozu.",
      priority: 15,
    },
    {
      code: "kontokorent",
      label: "Kontokorent",
      description:
        "Rámec na účtu, který čerpáte jen když potřebujete, a úrok platíte jen z čerpané části.",
      purposes: ["provoz"],
      all: [],
      any: [
        { metric: "inflowVolatility", op: "gte", value: 0.25 },
        { metric: "liquidityMonths", op: "lt", value: 1 },
      ],
      reason:
        "Příjmy během roku kolísají nebo je rezerva na účtu malá – rámec pokryje slabší měsíce.",
      priority: 12,
    },
    {
      code: "faktoring",
      label: "Faktoring",
      description: "Peníze za vystavené faktury dostanete hned, ne až po splatnosti.",
      purposes: ["provoz"],
      all: [
        { metric: "isNaturalPerson", op: "eq", value: 0 },
        { metric: "revenue", op: "gte", value: 3_000_000 },
      ],
      any: [],
      reason: "Pokud fakturujete firmám s delší splatností, uvolní peníze vázané v pohledávkách.",
      // [DOPLNIT s garantem] podmínky faktoringu (odběratelé, splatnost faktur)
      priority: 30,
    },
    {
      code: "zaruka_nrb",
      label: "Úvěr se zárukou NRB",
      // [OVĚŘIT] aktuální záruční programy NRB a jejich podmínky
      description: "Národní rozvojová banka ručí za část úvěru, banka pak snáz půjčí.",
      purposes: ALL_BUSINESS,
      all: [{ metric: "ebitda", op: "gt", value: 0 }],
      any: [
        { metric: "historyMonths", op: "lt", value: 36 },
        { metric: "equityRatio", op: "lt", value: 0.2 },
        { metric: "debtToEbitda", op: "gt", value: 3 },
      ],
      reason: "Záruka může nahradit chybějící zajištění nebo kratší historii firmy.",
      priority: 25,
    },
  ],
  forbiddenTerms: [
    "Komerční banka",
    "ČSOB",
    "Česká spořitelna",
    "Raiffeisen",
    "UniCredit",
    "Moneta",
    "Fio",
    "Air Bank",
    "mBank",
    "Oberbank",
    "Creditas",
    "J&T",
    "garantujeme",
    "zaručeně",
    "určitě dostanete",
    "bude schválen",
    "schválíme",
    "jistě získáte",
  ],
};
