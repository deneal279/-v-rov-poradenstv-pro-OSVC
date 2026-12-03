import { defaultCalculatorConfig, type CalculatorConfig, type LoanPurpose } from "./config";
import type { CalculatorInput, Refinement } from "./schema";

export type ScoreLevel = "high" | "medium" | "low";

export type ScoreFactor = {
  id: keyof CalculatorConfig["weights"];
  label: string;
  points: number;
  max: number;
};

export type Recommendation = {
  id: string;
  title: string;
  text: string;
  /** Čím vyšší, tím důležitější. */
  priority: number;
  href?: string;
};

export type LimitedBy = "cashflow" | "turnover" | "ownFunds" | "maximum" | "none";

/** Co konkrétní zpřesnění udělalo s výsledkem – pro vysvětlení laikovi. */
export type RefinementEffect = {
  id: "history" | "depreciation" | "osvc" | "ownFunds" | "collateral" | "trend";
  tone: "plus" | "minus" | "neutral";
  text: string;
};

export type CalculatorResult =
  | {
      kind: "consumer";
      configVersion: string;
      message: string;
    }
  | {
      kind: "estimate";
      configVersion: string;
      /** Úvěr v rozumné výši je podle orientačního výpočtu reálný. */
      feasible: boolean;
      range: { min: number; max: number } | null;
      /** Co výši omezuje nejvíc. */
      limitedBy: LimitedBy;
      /** Výsledek bez zpřesnění (jen když nějaké bylo zadáno) – pro porovnání „co se změnilo“. */
      baseline: { score: number; rangeMax: number | null } | null;
      refinementEffects: RefinementEffect[];
      score: number;
      level: ScoreLevel;
      factors: ScoreFactor[];
      recommendations: Recommendation[];
      products: string[];
      metrics: {
        profitMargin: number;
        currentDscr: number | null;
        freeMonthlyCapacity: number;
        termMonths: number;
        /** Roční zisk, ze kterého banka počítá splátky (po zpřesnění). */
        annualCashProfit: number;
        existingMonthlyPayments: number;
      };
    };

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** Současná hodnota anuity: kolik jistiny splatí měsíční splátka za n měsíců. */
export function annuityPrincipal(monthlyPayment: number, annualRate: number, months: number) {
  if (monthlyPayment <= 0 || months <= 0) return 0;
  const r = annualRate / 12;
  if (r === 0) return monthlyPayment * months;
  return (monthlyPayment * (1 - (1 + r) ** -months)) / r;
}

export function levelForScore(
  score: number,
  config: CalculatorConfig = defaultCalculatorConfig,
): ScoreLevel {
  if (score >= config.levels.high) return "high";
  if (score >= config.levels.medium) return "medium";
  return "low";
}

const productsByPurpose: Record<Exclude<LoanPurpose, "osobni">, string[]> = {
  provoz: ["Provozní úvěr", "Kontokorent"],
  stroje: ["Investiční úvěr", "Leasing"],
  vozidla: ["Leasing", "Investiční úvěr"],
  nemovitost: ["Investiční úvěr na nemovitost"],
  refinancovani: ["Refinanční úvěr"],
  jine: ["Provozní úvěr"],
};

const purposeDocs: Record<Exclude<LoanPurpose, "osobni">, { title: string; text: string }> = {
  provoz: {
    title: "Ukažte, na co peníze půjdou",
    text: "Připravte seznam zakázek nebo pohledávek. Banka u provozního úvěru chce vidět, z čeho ho splatíte.",
  },
  stroje: {
    title: "Mějte po ruce nabídku na stroj",
    text: "Nabídka nebo faktura od dodavatele urychlí schválení a ukáže, kolik přesně potřebujete.",
  },
  vozidla: {
    title: "Zvažte i leasing",
    text: "U vozidel bývá leasing jednodušší než úvěr. Připravte nabídku konkrétního vozu.",
  },
  nemovitost: {
    title: "Připravte podklady k nemovitosti",
    text: "Banka bude chtít kupní smlouvu nebo rozpočet a většinou i odhad ceny nemovitosti.",
  },
  refinancovani: {
    title: "Sepište své současné úvěry",
    text: "Připravte smlouvy a aktuální zůstatky úvěrů, které chcete nahradit.",
  },
  jine: {
    title: "Popište účel co nejkonkrétněji",
    text: "Čím jasněji vysvětlíte, k čemu peníze firmě pomohou, tím snáz najdeme vhodný úvěr.",
  },
};

/**
 * Orientační výpočet úvěrové připravenosti. Čistá funkce – žádná AI, žádná síť.
 * Výsledek NENÍ nabídka ani příslib úvěru.
 */
/** Bylo zadáno aspoň jedno zpřesnění? */
export function hasRefinement(refine: Refinement | undefined): refine is Refinement {
  if (!refine) return false;
  return Object.values(refine).some(
    (value) => value !== null && value !== undefined && value !== "",
  );
}

const INVESTMENT_PURPOSES: Array<Exclude<LoanPurpose, "osobni">> = [
  "stroje",
  "vozidla",
  "nemovitost",
];

export function calculateReadiness(
  input: CalculatorInput,
  config: CalculatorConfig = defaultCalculatorConfig,
  /** Dnešek – jen kvůli délce podnikání (parametr kvůli testům, výpočet zůstává čistý). */
  today: Date = new Date(),
): CalculatorResult {
  if (input.purpose === "osobni") {
    return {
      kind: "consumer",
      configVersion: config.version,
      message:
        "Pomáháme jen s úvěry na podnikání. Na osobní potřeby (bydlení, rodinné auto) se vztahují jiná pravidla a tuhle službu pro ně nenabízíme.",
    };
  }

  const purpose = input.purpose;
  const turnover = input.turnover;
  const profit = Math.max(0, input.profit);
  const existingAnnual = input.monthlyPayments * 12;
  const termMonths = config.termMonths[purpose];
  const rf = config.refinement;
  const refine = hasRefinement(input.refine) ? input.refine : null;
  const effects: RefinementEffect[] = [];

  // 0) Zpřesnění: z čeho banka skutečně počítá splátky (zisk podle režimu OSVČ + odpisy).
  const osvcFactor = refine?.osvcMode ? rf.osvcProfitFactor[refine.osvcMode] : 1;
  const depreciation = refine?.depreciation ?? 0;
  const cashProfit = profit * osvcFactor + depreciation * rf.depreciationAddBack;
  if (refine?.osvcMode && osvcFactor < 1)
    effects.push({
      id: "osvc",
      tone: "minus",
      text: `U paušální daně banka zisk neověří z účetnictví, proto počítáme opatrně jen s ${Math.round(osvcFactor * 100)} % zadaného zisku.`,
    });
  else if (refine?.osvcMode === "pausal_vydaje")
    effects.push({
      id: "osvc",
      tone: "neutral",
      text: "U paušálních výdajů banka obvykle vychází ze základu daně v přiznání – počítáme se zadaným ziskem.",
    });
  if (depreciation > 0 && rf.depreciationAddBack > 0)
    effects.push({
      id: "depreciation",
      tone: "plus",
      text: "Odpisy nejsou skutečný výdaj peněz, banka je k zisku přičítá. Prostor pro splátku je proto vyšší.",
    });

  // 1) Kapacita splácet: peníze na splátky / minimální DSCR − stávající splátky.
  const maxAnnualDebtService = cashProfit / config.minDscr;
  const freeAnnual = Math.max(0, maxAnnualDebtService - existingAnnual);
  const freeMonthlyCapacity = freeAnnual / 12;
  const byCashflow = annuityPrincipal(freeMonthlyCapacity, config.assumedAnnualRate, termMonths);

  // 2) Strop podle obratu (vyšší se zajištěním nemovitostí), vlastních zdrojů a maximum kalkulačky.
  const collateralBoost = refine?.collateral === "nemovitost" ? rf.collateralTurnoverBoost : 1;
  const byTurnover = turnover * config.turnoverCap[purpose] * collateralBoost;
  if (refine?.collateral === "nemovitost")
    effects.push({
      id: "collateral",
      tone: "plus",
      text: "Zajištění nemovitostí snižuje riziko banky – strop podle obratu je vyšší.",
    });
  const ownFundsRequired =
    refine?.ownFunds !== null &&
    refine?.ownFunds !== undefined &&
    rf.ownFundsPurposes.includes(purpose);
  // Úvěr pokryje nejvýš (1 − podíl) investice; investice je nejvýš vlastní zdroje ÷ podíl.
  const byOwnFunds = ownFundsRequired
    ? ((refine!.ownFunds ?? 0) * (1 - rf.minOwnShare)) / rf.minOwnShare
    : Infinity;
  if (ownFundsRequired)
    effects.push({
      id: "ownFunds",
      tone: (refine!.ownFunds ?? 0) > 0 ? "neutral" : "minus",
      text:
        (refine!.ownFunds ?? 0) > 0
          ? `Banka obvykle chce aspoň ${Math.round(rf.minOwnShare * 100)} % investice z vlastních peněz – podle toho je strop úvěru.`
          : `Bez vlastních zdrojů investiční úvěr banka obvykle nedá – chce aspoň ${Math.round(rf.minOwnShare * 100)} % investice z vlastních peněz.`,
    });

  const estimate = Math.min(byCashflow, byTurnover, byOwnFunds, config.maxLoanAmount);

  let limitedBy: LimitedBy = "none";
  if (estimate > 0) {
    if (estimate === byCashflow) limitedBy = "cashflow";
    else if (estimate === byOwnFunds) limitedBy = "ownFunds";
    else if (estimate === byTurnover) limitedBy = "turnover";
    else limitedBy = "maximum";
  } else {
    limitedBy = byOwnFunds === 0 ? "ownFunds" : "cashflow";
  }

  const floorTo = (value: number) => Math.floor(value / config.roundingStep) * config.roundingStep;
  const rangeMax = floorTo(estimate * config.rangeHighFactor);
  const rangeMin = floorTo(estimate * config.rangeLowFactor);
  const feasible = rangeMax >= config.minLoanAmount;
  const range = feasible ? { min: Math.max(rangeMin, config.minLoanAmount), max: rangeMax } : null;

  // 3) Skóre.
  const w = config.weights;
  const profitMargin = turnover > 0 ? profit / turnover : 0;
  const currentDscr = existingAnnual > 0 ? cashProfit / existingAnnual : null;
  const hasValidIco = input.ico.trim().length === 8;

  const factors: ScoreFactor[] = [
    {
      id: "profitability",
      label: "Ziskovost",
      max: w.profitability,
      points: clamp01(profitMargin / config.goodProfitMargin) * w.profitability,
    },
    {
      id: "debtService",
      label: "Současné splátky",
      max: w.debtService,
      points:
        currentDscr === null
          ? profit > 0
            ? w.debtService
            : 0
          : clamp01((currentDscr - 1) / (config.excellentDscr - 1)) * w.debtService,
    },
    {
      id: "capacity",
      label: "Prostor pro novou splátku",
      max: w.capacity,
      points:
        maxAnnualDebtService > 0 ? clamp01(freeAnnual / maxAnnualDebtService) * w.capacity : 0,
    },
    {
      id: "size",
      label: "Velikost obratu",
      max: w.size,
      points: clamp01(turnover / config.goodTurnover) * w.size,
    },
    {
      id: "completeness",
      label: "Úplnost údajů",
      max: w.completeness,
      points:
        (hasValidIco ? 0.5 : 0) * w.completeness + (purpose !== "jine" ? 0.5 : 0) * w.completeness,
    },
  ].map((factor) => ({ ...factor, points: Math.round(factor.points * 10) / 10 })) as ScoreFactor[];

  let score = Math.round(factors.reduce((sum, factor) => sum + factor.points, 0));

  // Zpřesnění, která mění skóre: délka podnikání a vývoj obratu.
  const historyMonths =
    refine?.foundedYear !== null && refine?.foundedYear !== undefined
      ? Math.max(0, (today.getFullYear() - refine.foundedYear) * 12 + today.getMonth())
      : null;
  const tooShortHistory = historyMonths !== null && historyMonths < rf.minHistoryMonths;
  const shortHistory =
    historyMonths !== null && !tooShortHistory && historyMonths < rf.shortHistoryMonths;
  if (tooShortHistory)
    effects.push({
      id: "history",
      tone: "minus",
      text: "Podnikáte kratší dobu, než banky obvykle chtějí. Úvěr bez zajištění je teď málo pravděpodobný – zvažte leasing nebo záruku.",
    });
  else if (shortHistory) {
    score -= rf.shortHistoryPenalty;
    effects.push({
      id: "history",
      tone: "minus",
      text: "Historie podnikání je zatím krátká, banka bude opatrnější.",
    });
  } else if (historyMonths !== null)
    effects.push({
      id: "history",
      tone: "plus",
      text: "Dostatečně dlouhá historie podnikání – to banky chtějí vidět.",
    });

  const previousTurnover = refine?.previousTurnover ?? null;
  const turnoverChange =
    previousTurnover && previousTurnover > 0 ? turnover / previousTurnover - 1 : null;
  if (turnoverChange !== null && turnoverChange <= -rf.turnoverDeclineAlert) {
    score -= rf.declinePenalty;
    effects.push({
      id: "trend",
      tone: "minus",
      text: `Obrat meziročně klesl o ${Math.round(-turnoverChange * 100)} %. Banka se bude ptát proč – připravte vysvětlení.`,
    });
  } else if (turnoverChange !== null && turnoverChange >= rf.turnoverGrowthNote)
    effects.push({
      id: "trend",
      tone: "plus",
      text: `Obrat meziročně vzrostl o ${Math.round(turnoverChange * 100)} % – růst banky vidí rády.`,
    });
  else if (turnoverChange !== null)
    effects.push({ id: "trend", tone: "neutral", text: "Obrat je meziročně zhruba stabilní." });

  score = Math.max(0, score);
  if (profit <= 0) score = Math.min(score, 25);
  if (!feasible) score = Math.min(score, 39);
  if (tooShortHistory) score = Math.min(score, 39);
  const level = levelForScore(score, config);

  // 4) Doporučení – seřazená podle dopadu, vracíme 3.
  const candidates: Recommendation[] = [];
  if (profit <= 0) {
    candidates.push({
      id: "loss",
      priority: 100,
      title: "Ztráta je pro banky hlavní překážka",
      text: "Pokud letos hospodaříte lépe, připravte průběžné výsledky. Poradce vám řekne, jestli má smysl žádat teď, nebo počkat.",
    });
  } else if (freeAnnual <= 0) {
    candidates.push({
      id: "payments-exhausted",
      priority: 95,
      title: "Současné splátky vyčerpávají váš zisk",
      text: "Na další úvěr teď nezbývá prostor. Pomoct může refinancování na delší splatnost, které splátky sníží.",
    });
  }
  if (profit > 0 && profitMargin < config.lowProfitMargin) {
    candidates.push({
      id: "low-margin",
      priority: 80,
      title: "Zisk je vzhledem k obratu nízký",
      text: "Banky se budou ptát proč. Připravte krátké vysvětlení (investice, jednorázové náklady) a letošní průběžné výsledky.",
    });
  }
  if (currentDscr !== null && currentDscr < config.minDscr * 1.5 && freeAnnual > 0) {
    candidates.push({
      id: "high-payments",
      priority: 75,
      title: "Splátky už berou velkou část zisku",
      text: "Sepište všechny úvěry a leasingy se zůstatky. Někdy se vyplatí je sloučit do jednoho úvěru s nižší splátkou.",
    });
  }
  if (feasible && limitedBy === "turnover") {
    candidates.push({
      id: "turnover-limit",
      priority: 60,
      title: "Výši teď omezuje obrat, ne zisk",
      text: "U větší částky pomůže zajištění (např. stroj nebo nemovitost) nebo záruka. Poradce najde banku, která to umí.",
      href: "/zaruka-nrb-jak-na-to",
    });
  }
  if (
    (purpose === "stroje" || purpose === "vozidla" || purpose === "nemovitost") &&
    level !== "high"
  ) {
    candidates.push({
      id: "guarantee",
      priority: 55,
      title: "Zeptejte se na úvěr se zárukou",
      text: "Pro investice malých firem existují státní záruky, které bance snižují riziko. Podívejte se, jak fungují.",
      href: "/zaruka-nrb-jak-na-to",
    });
  }
  if (tooShortHistory) {
    candidates.push({
      id: "short-history",
      priority: 98,
      title: "Krátká historie podnikání",
      text: "Banky obvykle chtějí aspoň jedno uzavřené účetní období. Mezitím pomůže leasing, záruka nebo zajištění – poradce poradí, co jde.",
      href: "/zaruka-nrb-jak-na-to",
    });
  }
  if (ownFundsRequired && limitedBy === "ownFunds") {
    candidates.push({
      id: "own-funds",
      priority: 85,
      title: "Výši teď omezují vlastní zdroje",
      text: `Banka obvykle chce aspoň ${Math.round(rf.minOwnShare * 100)} % investice z vlastních peněz. Pomoct může záruka, dotace nebo zajištění jiným majetkem.`,
    });
  }
  if (turnoverChange !== null && turnoverChange <= -rf.turnoverDeclineAlert) {
    candidates.push({
      id: "turnover-decline",
      priority: 70,
      title: "Vysvětlete pokles obratu",
      text: "Připravte krátké vysvětlení (ztráta zakázky, sezóna, změna sortimentu) a letošní průběžná čísla, která ukážou, že se to otáčí.",
    });
  }
  if (!hasValidIco) {
    candidates.push({
      id: "ico",
      priority: 50,
      title: "Přidejte IČO",
      text: "Při přípravě podkladů podle IČO ověříme firmu ve veřejných registrech a údaje vyplníme za vás.",
    });
  }
  candidates.push({
    id: `docs-${purpose}`,
    priority: 45,
    ...purposeDocs[purpose],
  });
  candidates.push({
    id: "basic-docs",
    priority: 40,
    title: "Připravte daňová přiznání a výpisy",
    // [DOPLNIT s garantem] – obvyklé období přiznání a výpisů
    text: "Banky obvykle chtějí přiznání za poslední 2 roky a výpisy z účtu za několik měsíců.",
    href: "/podklady-k-uveru-pro-sro",
  });

  candidates.push({
    id: "no-arrears",
    priority: 35,
    title: "Ověřte, že nemáte nedoplatky",
    text: "Banky často chtějí potvrzení od finančního úřadu, sociálky a pojišťovny. Vyřídit ho chvíli trvá, požádejte včas.",
  });

  const recommendations = candidates.sort((a, b) => b.priority - a.priority).slice(0, 3);

  const products = [...productsByPurpose[purpose]];
  // Začínající firmě dá spíš leasing (předmět sám je zajištění) – dáme ho na první místo.
  if (tooShortHistory && INVESTMENT_PURPOSES.includes(purpose)) {
    const at = products.indexOf("Leasing");
    if (at >= 0) products.splice(at, 1);
    products.unshift("Leasing");
  }
  if (feasible && (purpose === "stroje" || purpose === "nemovitost") && level !== "high") {
    products.push("Úvěr se zárukou");
  }

  return {
    kind: "estimate",
    configVersion: config.version,
    feasible,
    range,
    limitedBy,
    baseline: refine
      ? baselineOf(calculateReadiness({ ...input, refine: undefined }, config, today))
      : null,
    refinementEffects: effects,
    score,
    level,
    factors,
    recommendations,
    products,
    metrics: {
      profitMargin,
      currentDscr,
      freeMonthlyCapacity: Math.round(freeMonthlyCapacity),
      termMonths,
      annualCashProfit: Math.round(cashProfit),
      existingMonthlyPayments: input.monthlyPayments,
    },
  };
}

function baselineOf(result: CalculatorResult) {
  if (result.kind !== "estimate") return null;
  return { score: result.score, rangeMax: result.range?.max ?? null };
}
