import { describe, expect, it } from "vitest";
import { DEFAULT_ANALYSIS_CONFIG } from "@/lib/analysis";
import {
  ESG_QUESTIONS,
  esgCsv,
  esgPrefill,
  esgProgress,
  naceImpact,
  validateAnswer,
} from "@/lib/esg/questions";
import { repaymentPlan } from "./cashflow";
import { checkDraft, PLACEHOLDER_RE, templateTexts, type PackageFacts } from "./texts";

describe("plán splácení", () => {
  const plan = repaymentPlan({
    ebitda: 1_830_000,
    existingMonthly: 38_400,
    amount: 1_500_000,
    annualRate: 0.075,
    termMonths: 60,
  });
  it("splatí celou jistinu v daném počtu let", () => {
    expect(plan).toHaveLength(5);
    expect(plan.reduce((s, y) => s + y.principal, 0)).toBeCloseTo(1_500_000, -1);
    expect(plan[4].balanceEnd).toBe(0);
    expect(plan[0].balanceEnd).toBeGreaterThan(plan[1].balanceEnd);
  });
  it("splátky jsou stejné, úrok klesá, DSCR a zbytek peněz sedí", () => {
    expect(Math.abs(plan[0].newPayments - plan[3].newPayments)).toBeLessThan(5);
    expect(plan[0].interest).toBeGreaterThan(plan[4].interest);
    expect(plan[0].cashAfter).toBe(1_830_000 - plan[0].existingPayments - plan[0].newPayments);
    expect(plan[0].dscr).toBeCloseTo(1_830_000 / (38_400 * 12 + plan[0].newPayments), 2);
  });
  it("neúplný poslední rok", () => {
    const p = repaymentPlan({
      ebitda: 500_000,
      existingMonthly: 0,
      amount: 300_000,
      annualRate: 0.08,
      termMonths: 30,
    });
    expect(p).toHaveLength(3);
    expect(p[2].balanceEnd).toBe(0);
    expect(p[2].newPayments).toBeLessThan(p[1].newPayments);
  });
});

const facts: PackageFacts = {
  nazev: "Pekárna Svoboda s.r.o.",
  ico: "27074358",
  pravni_forma: "Společnost s ručením omezeným",
  sidlo: "Pekařská 3, 779 00 Olomouc",
  rok_vzniku: "2015",
  obor: null,
  ucel: "Stroje a technologie",
  popis_od_firmy: "Nová etážová pec, zvýší kapacitu o třetinu",
  pozadovana_castka: "1 500 000 Kč",
  investice: {
    predmet: "Etážová pec EP-4",
    dodavatel: "Pekařské stroje Ukázka s.r.o.",
    cena_bez_dph: "1 800 000 Kč",
    vlastni_zdroje: "300 000 Kč",
  },
  cisla: [{ rok: "2025", trzby: "8 420 000 Kč", ebitda: "1 830 000 Kč", zisk: "822 000 Kč" }],
  splatnost: "5 let",
  mesicni_splatka: "30 057 Kč",
};
const forbidden = DEFAULT_ANALYSIS_CONFIG.forbiddenTerms;

describe("návrhy textů balíčku", () => {
  it("šablona používá jen fakta a chybějící věci nechá k doplnění", () => {
    const t = templateTexts(facts);
    expect(checkDraft(t.companySummary, facts, forbidden)).toEqual([]);
    expect(checkDraft(t.purposeText, facts, forbidden)).toEqual([]);
    expect(t.companySummary).toMatch(PLACEHOLDER_RE);
    expect(t.purposeText).toContain("Etážová pec EP-4");
    expect(t.companySummary).toContain("od roku 2015");
  });
  it("kontrola odmítne vymyšlené číslo, slib i banku", () => {
    expect(
      checkDraft("Firma má 45 zaměstnanců a tržby 12 000 000 Kč. Roste.", facts, forbidden).join(
        " ",
      ),
    ).toContain("12 000 000");
    expect(
      checkDraft("Firma roste. Úvěr bude schválen jistě.", facts, forbidden).length,
    ).toBeGreaterThan(0);
    expect(
      checkDraft("Firma roste. Spolupracujeme s Fio bankou.", facts, forbidden).length,
    ).toBeGreaterThan(0);
  });
});

describe("ESG dotazník", () => {
  it("obor podle CZ-NACE", () => {
    expect(naceImpact(["10710"])).toBe("stredni");
    expect(naceImpact(["62010", "47110"])).toBe("nizsi");
    expect(naceImpact(["24100"])).toBe("vyssi");
    expect(naceImpact([])).toBeNull();
  });
  it("předvyplnění jen z dostupných dat a se zdrojem", () => {
    const p = esgPrefill({
      nace: ["10710"],
      insolvency: false,
      isNaturalPerson: false,
      purpose: "stroje",
    });
    expect(p.e_obor_riziko).toEqual({ value: "stredni", source: expect.stringContaining("ARES") });
    expect(p.g_insolvence.value).toBe("ne");
    expect(p.s_zamestnanci).toBeUndefined();
  });
  it("průběh, validace a export CSV", () => {
    expect(esgProgress({}).complete).toBe(false);
    const all = Object.fromEntries(
      ESG_QUESTIONS.filter((q) => !q.optional).map((q) => [q.id, q.options?.[0].value ?? "3"]),
    );
    expect(esgProgress(all).complete).toBe(true);
    expect(
      validateAnswer(
        ESG_QUESTIONS.find((q) => q.id === "s_zamestnanci")!,
        "abc",
      ),
    ).toBeTruthy();
    expect(
      validateAnswer(
        ESG_QUESTIONS.find((q) => q.id === "e_energie")!,
        "mozna",
      ),
    ).toBeTruthy();
    const csv = esgCsv({ e_energie: "ano" });
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toContain('"E";"Víte, kolik firma ročně spotřebuje energie');
    expect(csv).toContain('"Ano"');
    // CSV injection: vzorec z volného textu se neprovede
    const evil = esgCsv({ g_poznamka: '=HYPERLINK("http://zly.cz","klik")' });
    expect(evil).toContain(`"'=HYPERLINK(""http://zly.cz"",""klik"")"`);
    expect(esgCsv({ g_poznamka: "@SUM(1)" })).toContain(`"'@SUM(1)"`);
  });
});
