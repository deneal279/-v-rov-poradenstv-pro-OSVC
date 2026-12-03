import { describe, expect, it } from "vitest";
import { defaultCalculatorConfig as config } from "./config";
import { annuityPrincipal } from "./calculator";
import { annuityPayment, maxAffordableAmount, simulateLoan } from "./simulator";

describe("annuityPayment", () => {
  it("je inverzí k annuityPrincipal", () => {
    const pay = annuityPayment(1_000_000, 0.075, 60);
    expect(annuityPrincipal(pay, 0.075, 60)).toBeCloseTo(1_000_000, 2);
  });
  it("odpovídá známé hodnotě (1 mil. Kč, 7,5 %, 5 let ≈ 20 038 Kč)", () => {
    expect(Math.round(annuityPayment(1_000_000, 0.075, 60))).toBe(20_038);
  });
  it("bez úroku dělí rovnoměrně a nulové vstupy vrací 0", () => {
    expect(annuityPayment(120_000, 0, 12)).toBe(10_000);
    expect(annuityPayment(0, 0.07, 12)).toBe(0);
    expect(annuityPayment(100_000, 0.07, 0)).toBe(0);
  });
});

describe("simulateLoan", () => {
  it("vyšší sazba = vyšší splátka; úroky jsou kladné", () => {
    const r = simulateLoan({
      amount: 1_000_000,
      termMonths: 60,
      annualCashProfit: 1_200_000,
      existingMonthlyPayments: 0,
    });
    expect(r.payment.low).toBeLessThan(r.payment.mid);
    expect(r.payment.mid).toBeLessThan(r.payment.high);
    expect(r.totalInterest).toBeGreaterThan(0);
    expect(r.verdict).toBe("komfortni");
  });
  it("hodnotí napjaté a rizikové splácení podle krytí", () => {
    const base = { termMonths: 60, annualCashProfit: 400_000, existingMonthlyPayments: 0 };
    // splátka při 7,5 % ≈ 20 038 Kč/mil.; zisk 33 333 Kč/měs.
    expect(simulateLoan({ ...base, amount: 1_200_000 }, config).verdict).toBe("napjate");
    expect(simulateLoan({ ...base, amount: 1_500_000 }, config).verdict).toBe("riskantni");
    expect(simulateLoan({ ...base, amount: 2_000_000 }).monthlyBuffer).toBeLessThan(0);
  });
  it("započítá stávající splátky", () => {
    const a = simulateLoan({
      amount: 500_000,
      termMonths: 36,
      annualCashProfit: 600_000,
      existingMonthlyPayments: 0,
    });
    const b = simulateLoan({
      amount: 500_000,
      termMonths: 36,
      annualCashProfit: 600_000,
      existingMonthlyPayments: 20_000,
    });
    expect(b.dscr!).toBeLessThan(a.dscr!);
  });
});

describe("maxAffordableAmount", () => {
  it("vrátí částku, u které je krytí přesně na minimu", () => {
    const input = { termMonths: 60, annualCashProfit: 600_000, existingMonthlyPayments: 5_000 };
    const max = maxAffordableAmount(input);
    const r = simulateLoan({ ...input, amount: max });
    expect(r.dscr!).toBeGreaterThanOrEqual(config.minDscr - 0.001);
    expect(simulateLoan({ ...input, amount: max + 50_000 }).dscr!).toBeLessThan(config.minDscr);
  });
  it("bez prostoru vrátí 0", () => {
    expect(
      maxAffordableAmount({
        termMonths: 60,
        annualCashProfit: 100_000,
        existingMonthlyPayments: 50_000,
      }),
    ).toBe(0);
  });
});
