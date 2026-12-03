import { describe, expect, it } from "vitest";
import { formatRateRange, matchCatalog, sortMatches, type PublicProvider } from "./catalog";

const provider = (p: Partial<PublicProvider>): PublicProvider => ({
  id: p.name ?? "x",
  name: "X",
  kind: "banka",
  products: [],
  purposes: [],
  minAmount: null,
  maxAmount: null,
  maxTermMonths: null,
  minHistoryMonths: null,
  allowsOsvc: true,
  rateFrom: null,
  rateTo: null,
  ratesUpdatedOn: null,
  processingDays: null,
  summary: null,
  pros: [],
  cons: [],
  ...p,
});

const A = provider({
  name: "A",
  purposes: ["stroje"],
  minAmount: 300_000,
  maxAmount: 5_000_000,
  minHistoryMonths: 24,
  rateFrom: 7,
});
const B = provider({
  name: "B",
  purposes: ["stroje", "vozidla"],
  minAmount: 50_000,
  maxAmount: 10_000_000,
  minHistoryMonths: 6,
  rateFrom: 9,
});
const C = provider({ name: "C", purposes: ["nemovitost"], allowsOsvc: false, rateFrom: 5 });

describe("matchCatalog", () => {
  it("vhodní první, pak podle nejnižší sazby; nevhodní s důvodem", () => {
    const result = matchCatalog([C, B, A], {
      purpose: "stroje",
      amount: 1_000_000,
      termMonths: 60,
      historyMonths: 36,
      isOsvc: false,
    });
    expect(result.map((r) => [r.provider.name, r.fit])).toEqual([
      ["A", "vhodny"],
      ["B", "vhodny"],
      ["C", "spis_ne"],
    ]);
    expect(result[2].unmet).toContain("tento účel nefinancuje");
  });

  it("neznámá délka podnikání = „možná“ s vysvětlením, co nevíme", () => {
    const [a] = matchCatalog([A], {
      purpose: "stroje",
      amount: 1_000_000,
      termMonths: null,
      historyMonths: null,
      isOsvc: null,
    });
    expect(a.fit).toBe("mozna");
    expect(a.unknown).toEqual(["chce aspoň 24 měsíců podnikání"]);
  });

  it("částka mimo rozsah a OSVČ u poskytovatele jen pro firmy", () => {
    const [a] = matchCatalog([A], {
      purpose: "stroje",
      amount: 100_000,
      termMonths: null,
      historyMonths: 30,
      isOsvc: true,
    });
    expect(a.unmet[0]).toMatch(/půjčuje až od 300\s000 Kč/);
    const [c] = matchCatalog([C], {
      purpose: "nemovitost",
      amount: null,
      termMonths: null,
      historyMonths: null,
      isOsvc: true,
    });
    expect(c.unmet).toContain("nefinancuje OSVČ");
  });
});

describe("formatRateRange", () => {
  it("formátuje rozpětí česky s desetinnou čárkou", () => {
    expect(formatRateRange(6.4, 8.9)).toBe("6,4–8,9 % p. a.");
    expect(formatRateRange(7, null)).toBe("od 7,0 % p. a.");
    expect(formatRateRange(7, 7)).toBe("7,0 % p. a.");
    expect(formatRateRange(null, 9.5)).toBe("do 9,5 % p. a.");
    expect(formatRateRange(null, null)).toBeNull();
  });
});

describe("sortMatches", () => {
  it("řadí podle sazby a rychlosti, chybějící údaje na konec", () => {
    const P = provider({ name: "P", rateFrom: 5, processingDays: 20 });
    const Q = provider({ name: "Q", rateFrom: 8, processingDays: 3 });
    const R = provider({ name: "R" });
    const matches = matchCatalog([R, Q, P], {
      purpose: null,
      amount: null,
      termMonths: null,
      historyMonths: null,
      isOsvc: null,
    });
    expect(sortMatches(matches, "sazba").map((m) => m.provider.name)).toEqual(["P", "Q", "R"]);
    expect(sortMatches(matches, "rychlost").map((m) => m.provider.name)).toEqual(["Q", "P", "R"]);
  });
});
