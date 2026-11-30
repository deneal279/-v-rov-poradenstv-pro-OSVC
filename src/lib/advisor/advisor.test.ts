import { describe, expect, it } from "vitest";
import {
  ADVISOR_TRANSITIONS,
  columnOf,
  filterCases,
  overdue,
  sortForAttention,
  type BoardCase,
} from "./board";
import { matchProviders, type Provider } from "./providers";

const now = new Date("2026-11-30T12:00:00Z");
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000).toISOString();
const base: BoardCase = {
  id: "1",
  company_name: "Pekárna Svoboda s.r.o.",
  ico: "27074358",
  status: "predano",
  purpose_category: "stroje",
  requested_amount: 1_500_000,
  score: 91,
  status_since: daysAgo(1),
  consumer_flag: false,
  open_tasks: 0,
  overdue_tasks: 0,
  advisor_name: null,
};

describe("přehled případů", () => {
  it("sloupce kanbanu", () => {
    expect(columnOf("predano")).toBe("novy");
    expect(columnOf("doplneni")).toBe("kontrola");
    expect(columnOf("zamitnuto")).toBe("rozhodnuto");
    expect(columnOf("uzavreno")).toBeNull();
  });
  it("lhůty: po limitu je případ zvýrazněný", () => {
    expect(overdue("predano", daysAgo(1), now)).toMatchObject({ days: 1, overdue: false });
    expect(overdue("predano", daysAgo(3), now)).toMatchObject({ days: 3, overdue: true, limit: 2 });
    expect(overdue("nacerpano", daysAgo(100), now).overdue).toBe(false);
  });
  it("hledání bez diakritiky, podle IČO, filtr sloupce a lhůty", () => {
    const cases = [
      base,
      {
        ...base,
        id: "2",
        company_name: "Strojírna Novák",
        ico: "12345679",
        status: "podano",
        status_since: daysAgo(20),
      },
      { ...base, id: "3", status: "uzavreno" },
    ];
    expect(filterCases(cases, { q: "pekarna" }, now).map((c) => c.id)).toEqual(["1"]);
    expect(filterCases(cases, { q: "1234 5679" }, now).map((c) => c.id)).toEqual(["2"]);
    expect(filterCases(cases, { column: "podano" }, now).map((c) => c.id)).toEqual(["2"]);
    expect(filterCases(cases, { overdueOnly: true }, now).map((c) => c.id)).toEqual(["2"]);
    expect(filterCases(cases, {}, now).map((c) => c.id)).toEqual(["1", "2"]);
    expect(filterCases(cases, { column: "uzavreno" }, now).map((c) => c.id)).toEqual(["3"]);
  });
  it("pozornost: spotřebitelský příznak a lhůta první", () => {
    const sorted = sortForAttention(
      [
        base,
        { ...base, id: "2", status_since: daysAgo(5) },
        { ...base, id: "3", status: "k_posouzeni", consumer_flag: true },
      ],
      now,
    );
    expect(sorted.map((c) => c.id)).toEqual(["3", "2", "1"]);
  });
  it("přechody poradce odpovídají stavovému automatu", () => {
    expect(ADVISOR_TRANSITIONS.v_kontrole.map((t) => t.to)).toEqual([
      "podano",
      "doplneni",
      "uzavreno",
    ]);
    expect(ADVISOR_TRANSITIONS.podano.find((t) => t.to === "zamitnuto")?.reasonRequired).toBe(true);
  });
});

const p = (over: Partial<Provider>): Provider => ({
  id: over.name ?? "x",
  name: "X",
  kind: "banka",
  active: true,
  products: [],
  purposes: [],
  min_amount: null,
  max_amount: null,
  max_term_months: null,
  min_history_months: null,
  min_score: null,
  allows_osvc: true,
  required_docs: [],
  notes: null,
  ...over,
});

describe("návrh poskytovatelů", () => {
  const profile = {
    amount: 1_500_000,
    purpose: "stroje",
    termMonths: 60,
    historyMonths: 139,
    score: 91,
    isNaturalPerson: false,
    recommendedProducts: ["investicni_uver", "leasing"],
    uploadedDocTypes: ["vysledovka", "rozvaha"],
  };
  it("seřadí vhodné první a vysvětlí proč", () => {
    const res = matchProviders(
      [
        p({ name: "Malá", max_amount: 1_000_000, purposes: ["stroje"] }),
        p({
          name: "Velká",
          min_amount: 500_000,
          purposes: ["stroje", "provoz"],
          products: ["investicni_uver"],
          required_docs: ["vysledovka", "danove_priznani"],
        }),
        p({
          name: "Leasing",
          kind: "leasing",
          purposes: ["stroje"],
          products: ["leasing"],
          min_score: 95,
        }),
        p({ name: "Neaktivní", active: false }),
      ],
      profile,
    );
    expect(res.map((r) => r.provider.name)).toEqual(["Velká", "Leasing", "Malá"]);
    expect(res[0].fits).toBe(true);
    expect(res[0].missingDocs).toEqual(["danove_priznani"]);
    expect(res[2].unmet[0]).toMatch(/nad limitem/);
    expect(res[1].unmet).toEqual(["skóre pod 95"]);
  });
  it("OSVČ a účel", () => {
    const res = matchProviders(
      [p({ name: "Jen firmy", allows_osvc: false, purposes: ["provoz"] })],
      { ...profile, isNaturalPerson: true },
    );
    expect(res[0].unmet).toEqual(["nefinancuje tento účel", "nefinancuje OSVČ"]);
  });
});
