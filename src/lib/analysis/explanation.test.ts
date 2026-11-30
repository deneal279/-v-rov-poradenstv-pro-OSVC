import { describe, expect, it } from "vitest";
import { analyze } from "./analyze";
import { DEFAULT_ANALYSIS_CONFIG as cfg } from "./config";
import { checkExplanation, explanationFacts, templateExplanation } from "./explanation";
import { healthy, indebted, insolvent, seasonal, startupOsvc } from "./fixtures";

const firms = { healthy, indebted, startupOsvc, seasonal, insolvent };

describe("vysvětlení – podklady a kontrola výstupu AI", () => {
  it.each(Object.entries(firms))("šablona pro „%s“ má 5–8 vět a projde kontrolou", (_, firm) => {
    const result = analyze(firm, cfg);
    const sentences = templateExplanation(result);
    expect(sentences.length).toBeGreaterThanOrEqual(5);
    expect(sentences.length).toBeLessThanOrEqual(8);
    expect(checkExplanation(sentences, explanationFacts(result, firm), cfg.forbiddenTerms)).toEqual(
      { ok: true },
    );
    expect(sentences.join(" ")).toContain("ne o nabídku banky");
  });

  it("podklady pro AI obsahují jen vypočtené hodnoty (žádné surové vstupy dokumentů)", () => {
    const facts = explanationFacts(analyze(healthy, cfg), healthy);
    const json = JSON.stringify(facts);
    expect(json).toMatch(/1\s620\s000\sKč/);
    expect(json).not.toContain("Výsledovka 2025"); // zdroje ani texty dokumentů
    expect(json).not.toContain("1190000");
  });

  const result = analyze(healthy, cfg);
  const facts = explanationFacts(result, healthy);
  const ok = [
    "Vaše firma má skóre 100 ze 100.",
    "Orientačně vychází úvěr do 1 620 000 Kč na 5 let.",
    "Zisk s rezervou pokryje splátky.",
    "Hodí se investiční úvěr nebo leasing.",
    "Jde o odhad, ne o nabídku.",
  ];

  it("přijme text, který jen převypráví čísla", () => {
    expect(checkExplanation(ok, facts, cfg.forbiddenTerms)).toEqual({ ok: true });
  });

  it("odmítne vymyšlené nebo změněné číslo", () => {
    const bad = [...ok];
    bad[1] = "Orientačně vychází úvěr do 2 000 000 Kč na 5 let.";
    const check = checkExplanation(bad, facts, cfg.forbiddenTerms);
    expect(check.ok).toBe(false);
    if (!check.ok) expect(check.problems[0]).toContain("2 000 000");
  });

  it("odmítne slib schválení, název banky i špatný počet vět", () => {
    expect(
      checkExplanation(
        [...ok.slice(0, 4), "Úvěr vám bude určitě schválen."],
        facts,
        cfg.forbiddenTerms,
      ).ok,
    ).toBe(false);
    expect(
      checkExplanation(
        [...ok.slice(0, 4), "Zkuste Českou spořitelnu, Česká spořitelna to vezme."],
        facts,
        cfg.forbiddenTerms,
      ).ok,
    ).toBe(false);
    expect(checkExplanation(ok.slice(0, 3), facts, cfg.forbiddenTerms).ok).toBe(false);
    expect(checkExplanation([...ok, ...ok], facts, cfg.forbiddenTerms).ok).toBe(false);
  });

  it("odmítne úrokovou sazbu, která v podkladech není", () => {
    expect(
      checkExplanation([...ok.slice(0, 4), "Počítejte se sazbou 4,9 %."], facts, cfg.forbiddenTerms)
        .ok,
    ).toBe(false);
  });
});

describe("šablona – drobnosti", () => {
  it("stejná spodní a horní hranice se neopakuje", () => {
    const text = templateExplanation(analyze(healthy, cfg)).join(" ");
    expect(text).toMatch(/úvěr až 1\s620\s000\sKč/);
    expect(text).not.toMatch(/1\s620\s000\sKč až 1\s620\s000/);
  });
});
