import { describe, expect, it } from "vitest";
import { foundedYearOf, toPublicCompany } from "./public-company";

const subject = {
  ico: "25596641",
  name: "Pekárna U Mlýna s.r.o.",
  legalForm: "Společnost s ručením omezeným",
  group: "sro",
  foundedOn: "2011-09-01",
  dissolvedOn: null,
  address: { city: "Olomouc" },
  // pole, která se ven dostat nesmí
  dic: "CZ25596641",
  statutory: [{ name: "Jana Malá" }],
};

describe("toPublicCompany", () => {
  it("vrací jen veřejný výřez bez DIČ a osob", () => {
    const c = toPublicCompany(subject);
    expect(c).toEqual({
      ico: "25596641",
      name: "Pekárna U Mlýna s.r.o.",
      legalForm: "Společnost s ručením omezeným",
      isOsvc: false,
      foundedOn: "2011-09-01",
      dissolved: false,
      city: "Olomouc",
    });
    expect(JSON.stringify(c)).not.toMatch(/CZ25596641|Jana/);
  });
  it("pozná OSVČ a zaniklý subjekt", () => {
    const c = toPublicCompany({ ...subject, group: "osvc", dissolvedOn: "2024-01-01" });
    expect(c.isOsvc).toBe(true);
    expect(c.dissolved).toBe(true);
  });
});

describe("foundedYearOf", () => {
  it("vrátí rok, nebo null u chybějícího či nesmyslného data", () => {
    const c = toPublicCompany(subject);
    expect(foundedYearOf(c)).toBe(2011);
    expect(foundedYearOf({ ...c, foundedOn: null })).toBeNull();
    expect(foundedYearOf({ ...c, foundedOn: "1800-01-01" })).toBeNull();
    expect(foundedYearOf({ ...c, foundedOn: "3000-01-01" })).toBeNull();
  });
});
