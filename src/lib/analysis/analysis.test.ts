import { describe, expect, it } from "vitest";
import { analyze, conditionHolds, fulfilment } from "./analyze";
import { analysisConfigSchema, DEFAULT_ANALYSIS_CONFIG, type AnalysisConfig } from "./config";
import {
  annuityPayment,
  coefficientOfVariation,
  monthsBetween,
  principalFromPayment,
} from "./finance";
import { healthy, indebted, insolvent, seasonal, startupOsvc } from "./fixtures";
import { buildAnalysisInput, type ConfirmedRow } from "./input";

const cfg = DEFAULT_ANALYSIS_CONFIG;
const clone = (c: AnalysisConfig): AnalysisConfig => JSON.parse(JSON.stringify(c));

describe("finanční matematika", () => {
  it("anuita a zpětný výpočet jistiny se shodují", () => {
    const pay = annuityPayment(1_000_000, 0.075, 60);
    expect(pay).toBeCloseTo(20_037.95, 1);
    expect(principalFromPayment(pay, 0.075, 60)).toBeCloseTo(1_000_000, 4);
    expect(annuityPayment(120_000, 0, 12)).toBe(10_000);
  });
  it("kolísání a délka podnikání", () => {
    expect(coefficientOfVariation([100, 100, 100])).toBe(0);
    expect(coefficientOfVariation([100])).toBeNull();
    expect(monthsBetween("2026-03-15", "2026-11-30")).toBe(8);
    expect(monthsBetween("2026-03-15", "2026-11-14")).toBe(7);
  });
  it("plnění kritéria v obou směrech", () => {
    expect(fulfilment(1.5, 1, 2)).toBe(0.5);
    expect(fulfilment(3, 1, 2)).toBe(1);
    expect(fulfilment(3.5, 5, 2)).toBe(0.5);
    expect(fulfilment(6, 5, 2)).toBe(0);
  });
});

describe("konfigurace", () => {
  it("výchozí pravidla projdou validací", () => {
    expect(analysisConfigSchema.safeParse(cfg).success).toBe(true);
  });
  it("odmítne váhy se součtem jiným než 100", () => {
    const bad = clone(cfg);
    bad.criteria[0].weight += 5;
    const result = analysisConfigSchema.safeParse(bad);
    expect(result.success).toBe(false);
    expect(JSON.stringify(result.error?.issues)).toContain("Součet vah");
  });
});

describe("sada fiktivních firem", () => {
  it("1. zdravá s.r.o.: vysoké skóre, rozpětí omezené cenou stroje, investiční úvěr a leasing", () => {
    const r = analyze(healthy, cfg);
    expect(r.score).toBeGreaterThanOrEqual(85);
    expect(r.band.label).toBe("Výborně připraveno");
    expect(r.knockouts).toEqual([]);
    expect(r.metrics.ebitda.value).toBe(1_830_000);
    expect(r.metrics.ebitda.formula).toContain("Provozní výsledek hospodaření + odpisy");
    expect(r.metrics.debtToEbitda.value).toBeCloseTo(1_650_000 / 1_830_000, 6);
    expect(r.metrics.revenueTrend.value).toBeCloseTo(700_000 / 8_900_000, 6);
    expect(r.capacity.headline).toMatchObject({ termMonths: 60, high: 1_620_000 });
    expect(r.capacity.caps.map((c) => c.label)).toContain("Nejvýš 90 % ceny investice");
    expect(r.capacity.requested?.position).toBe("v_rozpeti");
    expect(r.products.map((p) => p.code)).toEqual(["investicni_uver", "leasing"]);
    expect(r.strengths.length).toBeGreaterThanOrEqual(5);
    expect(r.lowData).toBe(false);
  });

  it("2. zadlužená s.r.o.: nízké skóre, bez rozpětí, nejdřív řešit splátky a dluh", () => {
    const r = analyze(indebted, cfg);
    expect(r.score).toBeLessThan(40);
    expect(r.metrics.dscrWithRequest.value).toBeLessThan(1);
    expect(r.metrics.debtToEbitda.value).toBe(6);
    expect(r.capacity.blocked).toBe(true);
    expect(r.capacity.headline).toBeNull();
    expect(r.improvements[0].key).toBe("dscr");
    expect(r.improvements[1].key).toBe("debt_to_ebitda");
    expect(r.products.map((p) => p.code)).toContain("zaruka_nrb");
  });

  it("3. začínající OSVČ: náhrada EBITDA z výpisů po životních nákladech, strop skóre, leasing a NRB", () => {
    const r = analyze(startupOsvc, cfg);
    const monthlyNet = (95_000 + 110_000 + 102_000) / 3 - (60_000 + 70_000 + 64_000) / 3;
    expect(r.metrics.ebitda.value).toBeCloseTo(monthlyNet * 12 - 15_000 * 12, 6);
    expect(r.metrics.ebitda.formula).toContain("životní náklady");
    expect(r.metrics.historyMonths.value).toBe(8);
    expect(r.knockouts.map((k) => k.key)).toEqual(["kratka_historie"]);
    expect(r.score).toBeLessThanOrEqual(55);
    expect(r.capacity.headline).not.toBeNull();
    expect(r.products.map((p) => p.code)).toEqual(["leasing", "zaruka_nrb"]);
    expect(r.improvements[0].kind).toBe("knockout");
    // Kritéria bez dat (rozvaha, trend) se nevyhodnocují, ale jsou v „Co zlepšit“ jako chybějící
    expect(r.criteria.find((c) => c.key === "equity_ratio")?.fulfilment).toBeNull();
  });

  it("4. sezónní firma: rozpozná kolísání příjmů a doporučí kontokorent jako první", () => {
    const r = analyze(seasonal, cfg);
    expect(r.metrics.inflowVolatility.value).toBeGreaterThan(0.5);
    expect(r.products[0].code).toBe("kontokorent");
    expect(r.score).toBeGreaterThanOrEqual(60);
    expect(r.capacity.headline?.high).toBeLessThanOrEqual(0.3 * 6_200_000);
  });

  it("5. insolvence: skóre 0, žádný odhad ani produkty, poradce", () => {
    const r = analyze(insolvent, cfg);
    expect(r.score).toBe(0);
    expect(r.capacity.blocked).toBe(true);
    expect(r.capacity.headline).toBeNull();
    expect(r.products).toEqual([]);
    expect(r.improvements[0]).toMatchObject({ key: "insolvence", kind: "knockout" });
    expect(r.headline).toContain("insolvenčním rejstříku");
  });
});

describe("vlastnosti výpočtu", () => {
  it("je deterministický", () => {
    expect(JSON.stringify(analyze(seasonal, cfg))).toBe(JSON.stringify(analyze(seasonal, cfg)));
  });

  it("„Co zlepšit“ je seřazené podle dopadu a každý bod má akci", () => {
    for (const firm of [healthy, indebted, startupOsvc, seasonal]) {
      const items = analyze(firm, cfg).improvements.filter(
        (i) => i.kind !== "knockout" && i.key !== "pozadovana_castka",
      );
      const impacts = items.map((i) => i.impact);
      expect(impacts).toEqual([...impacts].sort((a, b) => b - a));
      for (const i of items) expect(i.action.length).toBeGreaterThan(20);
    }
  });

  it("váhy a prahy se berou z konfigurace", () => {
    const strict = clone(cfg);
    strict.criteria.find((c) => c.key === "dscr")!.good = 4;
    expect(analyze(healthy, strict).score).toBeLessThan(analyze(healthy, cfg).score);
  });

  it("produkty se řídí konfigurací, ne kódem", () => {
    const noOverdraft = clone(cfg);
    noOverdraft.products = noOverdraft.products.filter((p) => p.code !== "kontokorent");
    expect(analyze(seasonal, noOverdraft).products.map((p) => p.code)).not.toContain("kontokorent");
  });

  it("vyšší požadovaná částka než rozpětí → konkrétní doporučení", () => {
    const r = analyze({ ...seasonal, request: { purpose: "provoz", amount: 5_000_000 } }, cfg);
    expect(r.capacity.requested?.position).toBe("nad");
    expect(r.improvements.find((i) => i.key === "pozadovana_castka")?.action).toMatch(
      /nejvýš zhruba/,
    );
  });

  it("chybějící hodnota v podmínce = podmínka neplatí", () => {
    const r = analyze(startupOsvc, cfg);
    expect(conditionHolds(r.metrics, { metric: "equityRatio", op: "lt", value: 1 })).toBe(false);
  });

  it("bez dat: nízká úplnost a žádný odhad", () => {
    const r = analyze({ ...startupOsvc, statements: [], debts: { declaredNone: false } }, cfg);
    expect(r.lowData).toBe(true);
    expect(r.capacity.headline).toBeNull();
  });
});

describe("vstup z potvrzených hodnot", () => {
  const row = (
    doc_type: ConfirmedRow["doc_type"],
    field_key: string,
    value: number,
    period: string,
    document_id = doc_type + period,
  ): ConfirmedRow => ({
    document_id,
    doc_type,
    original_filename: `${doc_type}.pdf`,
    field_key,
    period_label: period,
    doc_period_label: period,
    value_numeric: value,
    source_page: 2,
  });

  it("výkaz má přednost před přiznáním, roky a výpisy seřadí od nejnovějšího, zdroj se stranou", () => {
    const input = buildAnalysisInput({
      rows: [
        row("danove_priznani", "obrat", 1, "2025"),
        row("vysledovka", "obrat", 8_420_000, "2025"),
        row("vysledovka", "obrat", 7_900_000, "2024"),
        row("vypis_z_uctu", "konecny_zustatek", 499_000, "10/2026"),
        row("vypis_z_uctu", "konecny_zustatek", 566_300, "11/2026"),
        row("rozvaha", "vlastni_kapital", 2_740_000, "31. 12. 2025"),
      ],
      entity: healthy.entity,
      request: healthy.request,
      debtsDeclaredNone: true,
      asOf: "2026-11-30",
    });
    expect(input.years.map((y) => y.period)).toEqual(["2025", "2024"]);
    expect(input.years[0].revenue?.value).toBe(8_420_000);
    expect(input.years[0].revenue?.source.label).toBe("Výkaz zisku a ztráty 2025, str. 2");
    expect(input.statements.map((s) => s.period)).toEqual(["11/2026", "10/2026"]);
    expect(input.balance?.equity?.value).toBe(2_740_000);
    expect(input.debts.declaredNone).toBe(true);
  });
});
