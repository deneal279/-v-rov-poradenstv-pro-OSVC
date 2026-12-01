import { describe, expect, it } from "vitest";
import { funnelConversions, FUNNEL_STEPS } from "./funnel";

describe("trychtýř", () => {
  it("má kroky v pořadí ze zadání", () => {
    expect(FUNNEL_STEPS.map((s) => s.event)).toEqual([
      "calculator_completed",
      "signup",
      "ico_entered",
      "documents_uploaded",
      "analysis_viewed",
      "package_generated",
      "handed_to_advisor",
    ]);
  });
  it("spočítá konverze krok po kroku i od začátku", () => {
    const rows = funnelConversions({
      calculator_completed: 200,
      signup: 50,
      ico_entered: 40,
      documents_uploaded: 20,
      analysis_viewed: 18,
      package_generated: 10,
      handed_to_advisor: 8,
    });
    expect(rows[1]).toMatchObject({ count: 50, fromPrevious: 0.25, fromStart: 0.25 });
    expect(rows[6]).toMatchObject({ count: 8, fromPrevious: 0.8, fromStart: 0.04 });
    expect(rows[0].fromPrevious).toBeNull();
  });
  it("prázdná data bez dělení nulou", () => {
    expect(
      funnelConversions({}).every(
        (r) => r.count === 0 && (r.fromPrevious === null || Number.isFinite(r.fromPrevious)),
      ),
    ).toBe(true);
  });
});
