import { describe, expect, it } from "vitest";
import {
  annuityPrincipal,
  calculateReadiness,
  calculatorInputSchema,
  defaultCalculatorConfig,
  levelForScore,
  type CalculatorInput,
} from "./index";

const base: CalculatorInput = {
  ico: "27082440",
  turnover: 12_000_000,
  profit: 1_500_000,
  monthlyPayments: 20_000,
  purpose: "stroje",
};

function estimate(input: Partial<CalculatorInput> = {}, config = defaultCalculatorConfig) {
  const result = calculateReadiness({ ...base, ...input }, config);
  if (result.kind !== "estimate") throw new Error("očekáván odhad");
  return result;
}

describe("annuityPrincipal", () => {
  it("bez úroku = splátka × počet měsíců", () => {
    expect(annuityPrincipal(10_000, 0, 12)).toBe(120_000);
  });
  it("s úrokem je jistina menší než součet splátek", () => {
    const principal = annuityPrincipal(10_000, 0.075, 60);
    expect(principal).toBeLessThan(600_000);
    expect(principal).toBeCloseTo(499_053.08, 1);
  });
  it("nulová splátka = nulová jistina", () => {
    expect(annuityPrincipal(0, 0.075, 60)).toBe(0);
  });
});

describe("calculateReadiness – zdravá firma", () => {
  const result = estimate();

  it("je deterministický", () => {
    expect(calculateReadiness(base)).toEqual(calculateReadiness(base));
  });
  it("vrací rozpětí zaokrouhlené na 10 000 Kč", () => {
    expect(result.feasible).toBe(true);
    expect(result.range).not.toBeNull();
    expect(result.range!.min % 10_000).toBe(0);
    expect(result.range!.max % 10_000).toBe(0);
    expect(result.range!.min).toBeLessThan(result.range!.max);
  });
  it("výše odpovídá kapacitě splácet", () => {
    // (1 500 000 / 1,25 − 240 000) / 12 = 80 000 Kč měsíčně, 60 měsíců, 7,5 %
    const expected = annuityPrincipal(80_000, 0.075, 60);
    expect(result.limitedBy).toBe("cashflow");
    expect(result.range!.max).toBe(Math.floor(expected / 10_000) * 10_000);
  });
  it("má vysoké skóre a 3 doporučení", () => {
    expect(result.score).toBeGreaterThanOrEqual(70);
    expect(result.level).toBe("high");
    expect(result.recommendations).toHaveLength(3);
  });
  it("součet faktorů odpovídá skóre", () => {
    const sum = result.factors.reduce((acc, f) => acc + f.points, 0);
    expect(Math.round(sum)).toBe(result.score);
    expect(result.factors.reduce((acc, f) => acc + f.max, 0)).toBe(100);
  });
});

describe("calculateReadiness – hraniční situace", () => {
  it("osobní účel → mimo rozsah služby", () => {
    const result = calculateReadiness({ ...base, purpose: "osobni" });
    expect(result.kind).toBe("consumer");
  });

  it("ztráta → bez rozpětí, nízké skóre, doporučení o ztrátě první", () => {
    const result = estimate({ profit: 0 });
    expect(result.feasible).toBe(false);
    expect(result.range).toBeNull();
    expect(result.score).toBeLessThanOrEqual(25);
    expect(result.recommendations[0].id).toBe("loss");
  });

  it("splátky vyčerpávají zisk → bez rozpětí, doporučí refinancování", () => {
    const result = estimate({ monthlyPayments: 120_000 });
    expect(result.feasible).toBe(false);
    expect(result.recommendations[0].id).toBe("payments-exhausted");
    expect(result.level).toBe("low");
  });

  it("malý obrat omezí výši stropem podle obratu", () => {
    const result = estimate({
      turnover: 1_000_000,
      profit: 600_000,
      monthlyPayments: 0,
      purpose: "provoz",
    });
    expect(result.limitedBy).toBe("turnover");
    expect(result.range!.max).toBe(250_000);
  });

  it("výše nikdy nepřekročí maximum kalkulačky", () => {
    const result = estimate({
      turnover: 500_000_000,
      profit: 100_000_000,
      monthlyPayments: 0,
      purpose: "nemovitost",
    });
    expect(result.range!.max).toBeLessThanOrEqual(defaultCalculatorConfig.maxLoanAmount);
    expect(result.limitedBy).toBe("maximum");
  });

  it("vyšší splátky nikdy nezvýší odhad ani skóre (monotonie)", () => {
    let previous = estimate({ monthlyPayments: 0 });
    for (const payments of [10_000, 30_000, 60_000, 90_000]) {
      const next = estimate({ monthlyPayments: payments });
      expect(next.range?.max ?? 0).toBeLessThanOrEqual(previous.range?.max ?? 0);
      expect(next.score).toBeLessThanOrEqual(previous.score);
      previous = next;
    }
  });

  it("vyšší zisk nikdy nesníží odhad (monotonie)", () => {
    let previous = estimate({ profit: 200_000 });
    for (const profit of [400_000, 800_000, 1_600_000]) {
      const next = estimate({ profit });
      expect(next.range?.max ?? 0).toBeGreaterThanOrEqual(previous.range?.max ?? 0);
      previous = next;
    }
  });

  it("bez IČO doporučí jeho doplnění", () => {
    const result = estimate({ ico: "" });
    expect(result.recommendations.map((r) => r.id)).toContain("ico");
  });

  it("parametry jdou přepsat konfigurací", () => {
    const strict = { ...defaultCalculatorConfig, minDscr: 2 };
    expect(estimate({}, strict).range!.max).toBeLessThan(estimate().range!.max);
  });
});

describe("levelForScore", () => {
  it("hranice úrovní", () => {
    expect(levelForScore(70)).toBe("high");
    expect(levelForScore(69)).toBe("medium");
    expect(levelForScore(40)).toBe("medium");
    expect(levelForScore(39)).toBe("low");
  });
});

describe("calculatorInputSchema", () => {
  it("přijme platný vstup a prázdné IČO", () => {
    expect(calculatorInputSchema.safeParse(base).success).toBe(true);
    expect(calculatorInputSchema.safeParse({ ...base, ico: "" }).success).toBe(true);
  });
  it("odmítne neplatné IČO, chybějící obrat a zisk vyšší než obrat", () => {
    expect(calculatorInputSchema.safeParse({ ...base, ico: "12345678" }).success).toBe(false);
    expect(calculatorInputSchema.safeParse({ ...base, turnover: 0 }).success).toBe(false);
    const result = calculatorInputSchema.safeParse({ ...base, profit: 20_000_000 });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path).toEqual(["profit"]);
  });
});

describe("calculateReadiness – nepovinná zpřesnění", () => {
  const today = new Date(2026, 11, 3);
  const refined = (refine: CalculatorInput["refine"], input: Partial<CalculatorInput> = {}) => {
    const result = calculateReadiness(
      { ...base, ...input, refine },
      defaultCalculatorConfig,
      today,
    );
    if (result.kind !== "estimate") throw new Error("očekáván odhad");
    return result;
  };

  it("bez zpřesnění je výsledek stejný jako dřív a nemá srovnání", () => {
    const plain = estimate();
    const empty = refined({ foundedYear: null, depreciation: null, osvcMode: "", collateral: "" });
    expect(empty.range).toEqual(plain.range);
    expect(empty.score).toBe(plain.score);
    expect(empty.baseline).toBeNull();
    expect(empty.refinementEffects).toEqual([]);
  });

  it("odpisy zvýší prostor pro splátku (u firmy omezené ziskem)", () => {
    const input = { profit: 600_000, monthlyPayments: 20_000 };
    const plain = refined(undefined, input);
    const withDep = refined({ depreciation: 400_000 }, input);
    expect(plain.limitedBy).toBe("cashflow");
    expect(withDep.range!.max).toBeGreaterThan(plain.range!.max);
    expect(withDep.baseline?.rangeMax).toBe(plain.range!.max);
    expect(withDep.refinementEffects.map((e) => e.id)).toContain("depreciation");
  });

  it("paušální daň: počítá opatrně s nižším ziskem", () => {
    const input = { profit: 600_000, monthlyPayments: 0 };
    const plain = refined(undefined, input);
    const flat = refined({ osvcMode: "pausalni_dan" }, input);
    expect(flat.range!.max).toBeLessThan(plain.range!.max);
    expect(flat.refinementEffects[0]).toMatchObject({ id: "osvc", tone: "minus" });
  });

  it("paušální výdaje: zisk beze změny, jen vysvětlení", () => {
    const plain = refined(undefined);
    const lump = refined({ osvcMode: "pausal_vydaje" });
    expect(lump.range).toEqual(plain.range);
    expect(lump.refinementEffects[0]).toMatchObject({ id: "osvc", tone: "neutral" });
  });

  it("vlastní zdroje omezí investiční úvěr na 85 % investice", () => {
    const result = refined({ ownFunds: 150_000 });
    // 150 000 je 15 % investice 1 000 000 → úvěr nejvýš 850 000
    expect(result.range!.max).toBe(850_000);
    expect(result.limitedBy).toBe("ownFunds");
    expect(result.recommendations.map((r) => r.id)).toContain("own-funds");
  });

  it("vlastní zdroje 0 u investice: úvěr nereálný", () => {
    const result = refined({ ownFunds: 0 });
    expect(result.feasible).toBe(false);
    expect(result.limitedBy).toBe("ownFunds");
  });

  it("vlastní zdroje se u provozního úvěru neuplatní", () => {
    const plain = refined(undefined, { purpose: "provoz" });
    const result = refined({ ownFunds: 0 }, { purpose: "provoz" });
    expect(result.range).toEqual(plain.range);
  });

  it("zajištění nemovitostí zvedne strop podle obratu", () => {
    const input = { turnover: 2_000_000, profit: 600_000, monthlyPayments: 0 };
    const plain = refined(undefined, input);
    const secured = refined({ collateral: "nemovitost" }, input);
    expect(plain.limitedBy).toBe("turnover");
    expect(secured.range!.max).toBeGreaterThan(plain.range!.max);
  });

  it("podnikání kratší než rok: skóre nejvýš 39, doporučení a leasing", () => {
    const result = refined({ foundedYear: 2026 });
    expect(result.score).toBeLessThanOrEqual(39);
    expect(result.recommendations[0].id).toBe("short-history");
    expect(result.products[0]).toBe("Leasing");
  });

  it("krátká historie (1–2 roky) ubere body, dlouhá je plus", () => {
    const plain = refined(undefined);
    expect(refined({ foundedYear: 2025 }).score).toBe(plain.score - 10);
    const long = refined({ foundedYear: 2015 });
    expect(long.score).toBe(plain.score);
    expect(long.refinementEffects[0]).toMatchObject({ id: "history", tone: "plus" });
  });

  it("výrazný pokles obratu ubere body a přidá doporučení", () => {
    const plain = refined(undefined);
    const falling = refined({ previousTurnover: 16_000_000 });
    expect(falling.score).toBe(plain.score - 10);
    expect(falling.recommendations.map((r) => r.id)).toContain("turnover-decline");
    expect(refined({ previousTurnover: 10_000_000 }).refinementEffects[0]).toMatchObject({
      id: "trend",
      tone: "plus",
    });
  });

  it("schéma: rok v budoucnosti a záporné částky odmítne, prázdná pole projdou", () => {
    const ok = calculatorInputSchema.safeParse({
      ...base,
      refine: { foundedYear: null, depreciation: null, osvcMode: "", collateral: "" },
    });
    expect(ok.success).toBe(true);
    const bad = calculatorInputSchema.safeParse({
      ...base,
      refine: { foundedYear: 3000, depreciation: -5 },
    });
    expect(bad.success).toBe(false);
  });
});
