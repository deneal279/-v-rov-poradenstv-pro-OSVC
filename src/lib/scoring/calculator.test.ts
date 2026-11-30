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
