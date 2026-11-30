import { describe, expect, it } from "vitest";
import { detectConsumerPurpose } from "./consumer-purpose";

const check = (
  description: string,
  purpose: Parameters<typeof detectConsumerPurpose>[0]["purpose"] = "jine",
) => detectConsumerPurpose({ purpose, description });

describe("detekce spotřebitelského účelu", () => {
  it.each([
    "Potřebuji peníze na dovolenou u moře",
    "Rodinné auto pro manželku",
    "Koupě bytu pro rodinu",
    "Nová televize a spotřebiče",
    "Na svatbu dcery",
    "Na osobní potřebu",
  ])("označí: %s", (text) => {
    expect(check(text).flagged).toBe(true);
  });

  it.each([
    "Nový CNC stroj na výrobu dílů",
    "Dodávka pro instalatérskou firmu",
    "Předfinancování zakázky pro hotel",
    "Rekonstrukce dílny a nákup nářadí",
    "Zásoby mouky na sezónu",
  ])("neoznačí podnikatelský účel: %s", (text) => {
    expect(check(text).flagged).toBe(false);
  });

  it("výběr „osobní potřeba“ označí vždy", () => {
    expect(detectConsumerPurpose({ purpose: "osobni", description: "" })).toEqual({
      flagged: true,
      reasons: ["vybrán osobní účel"],
    });
  });

  it("funguje bez ohledu na diakritiku a velikost písmen", () => {
    expect(check("DOVOLENA na Kanárech").flagged).toBe(true);
  });

  it("uvede důvod", () => {
    expect(check("auto pro rodinu").reasons).toContain("potřeby rodiny");
  });
});
