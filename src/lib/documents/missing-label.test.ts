import { describe, expect, it } from "vitest";
import { missingLabel } from "./missing-label";

describe("missingLabel", () => {
  it("skloňuje podle počtu", () => {
    expect(missingLabel(1)).toBe("Nahrajte ještě 1 povinný dokument");
    expect(missingLabel(3)).toBe("Nahrajte ještě 3 povinné dokumenty");
    expect(missingLabel(5)).toBe("Nahrajte ještě 5 povinných dokumentů");
  });
  it("bez chybějících vede ke kontrole", () => {
    expect(missingLabel(0)).toBe("Nahrajte a zkontrolujte dokumenty");
  });
});
