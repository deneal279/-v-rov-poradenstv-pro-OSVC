import { describe, expect, it } from "vitest";
import {
  formatCzk,
  formatCzkInput,
  formatCzkRange,
  formatDate,
  formatDecimal,
  formatPercent,
  parseCzkInput,
} from "./format";

const NBSP = " ";

describe("formatCzk", () => {
  it("formátuje celé koruny s nedělitelnými mezerami", () => {
    expect(formatCzk(1_250_000)).toBe(`1${NBSP}250${NBSP}000${NBSP}Kč`);
  });
  it("umí desetinná místa s čárkou", () => {
    expect(formatCzk(1234.5, { decimals: true })).toBe(`1${NBSP}234,50${NBSP}Kč`);
  });
  it("formátuje nulu a záporné hodnoty", () => {
    expect(formatCzk(0)).toBe(`0${NBSP}Kč`);
    expect(formatCzk(-5000)).toMatch(/5 000 Kč$/);
  });
});

describe("formatCzkRange", () => {
  it("vypíše rozpětí s jednou měnou", () => {
    expect(formatCzkRange(1_200_000, 1_800_000)).toBe(
      `1${NBSP}200${NBSP}000${NBSP}–${NBSP}1${NBSP}800${NBSP}000${NBSP}Kč`,
    );
  });
  it("stejné hodnoty vypíše jako jednu částku", () => {
    expect(formatCzkRange(500_000, 500_000)).toBe(`500${NBSP}000${NBSP}Kč`);
  });
});

describe("ostatní formáty", () => {
  it("datum ve tvaru 30. 11. 2026", () => {
    expect(formatDate(new Date("2026-11-30T12:00:00Z"))).toBe(`30.${NBSP}11.${NBSP}2026`);
  });
  it("desetinná čárka", () => {
    expect(formatDecimal(1.25)).toBe("1,25");
  });
  it("procenta", () => {
    expect(formatPercent(0.125)).toBe(`12,5${NBSP}%`);
  });
});

describe("vstup částky", () => {
  it("parsuje různé zápisy", () => {
    expect(parseCzkInput("1 250 000 Kč")).toBe(1_250_000);
    expect(parseCzkInput("1.250.000")).toBe(1_250_000);
    expect(parseCzkInput(`1${NBSP}250`)).toBe(1250);
    expect(parseCzkInput("")).toBeNull();
    expect(parseCzkInput("abc")).toBeNull();
  });
  it("formátuje během psaní", () => {
    expect(formatCzkInput("1250000")).toBe(`1${NBSP}250${NBSP}000`);
    expect(formatCzkInput("0012")).toBe("12");
    expect(formatCzkInput("")).toBe("");
  });
});
