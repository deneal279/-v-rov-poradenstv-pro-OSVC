import { describe, expect, it } from "vitest";
import { collectionOfDocuments } from "./collection";

describe("Sbírka listin", () => {
  it("s.r.o. a a.s. dostanou odkaz podle IČO", () => {
    for (const group of ["sro", "as"] as const) {
      const info = collectionOfDocuments("25596641", group, true);
      expect(info.applicable).toBe(true);
      if (info.applicable) expect(info.searchUrl).toContain("ico=25596641");
    }
  });
  it("OSVČ jde přes daňová přiznání", () => {
    const info = collectionOfDocuments("87654326", "osvc", false);
    expect(info).toMatchObject({ applicable: false });
    if (!info.applicable) expect(info.reason).toMatch(/daňových přiznání/);
  });
});
