import { describe, expect, it } from "vitest";
import { isValidIco, normalizeIcoInput, padIco, validateIco } from "./ico";

describe("isValidIco", () => {
  it("přijme platná IČO", () => {
    expect(isValidIco("27082440")).toBe(true);
    expect(isValidIco("00006947")).toBe(true);
    expect(isValidIco("25596641")).toBe(true);
  });
  it("odmítne špatnou kontrolní číslici", () => {
    expect(isValidIco("27082441")).toBe(false);
  });
  it("odmítne špatný formát", () => {
    expect(isValidIco("1234567")).toBe(false);
    expect(isValidIco("abcdefgh")).toBe(false);
  });
});

describe("normalizeIcoInput a padIco", () => {
  it("odstraní mezery a předponu CZ", () => {
    expect(normalizeIcoInput("CZ 270 82 440")).toBe("27082440");
  });
  it("ořízne na 8 číslic", () => {
    expect(normalizeIcoInput("1234567890")).toBe("12345678");
  });
  it("doplní nuly zleva", () => {
    expect(padIco("6947")).toBe("00006947");
  });
});

describe("validateIco", () => {
  it("vrací srozumitelné chyby", () => {
    expect(validateIco("")).toMatchObject({ ok: false, reason: "empty" });
    expect(validateIco("123")).toMatchObject({ ok: false, reason: "length" });
    expect(validateIco("27082441")).toMatchObject({ ok: false, reason: "checksum" });
    expect(validateIco("27082440")).toEqual({ ok: true });
  });
});
