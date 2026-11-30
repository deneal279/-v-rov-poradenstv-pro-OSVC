import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { buildChecklist } from "./checklist";
import { pdfPageCount, sniffFileType } from "./sniff";
import { xlsxToText } from "./xlsx";

const fixture = (name: string) =>
  new Uint8Array(readFileSync(join(process.cwd(), "fixtures/dokumenty", name)));

describe("kontrola typu podle obsahu", () => {
  it.each([
    ["vysledovka-2025.pdf", "application/pdf"],
    ["vypis-foto-11-2026.png", "image/png"],
    ["prehled-uveru.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
    ["vypis-z-uctu-10-2026.csv", "text/csv"],
  ])("%s → %s", (name, mime) => {
    expect(sniffFileType(fixture(name))).toEqual({ ok: true, mime });
  });

  it("rozpozná JPEG", () => {
    expect(sniffFileType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46]))).toEqual({
      ok: true,
      mime: "image/jpeg",
    });
  });

  it("odmítne HTML se skriptem vydávané za PDF (přípona nerozhoduje)", () => {
    const result = sniffFileType(fixture("podvrh-faktura.pdf"));
    expect(result.ok).toBe(false);
  });

  it("odmítne spustitelný soubor a obecný ZIP", () => {
    expect(sniffFileType(new Uint8Array([0x4d, 0x5a, 0x90, 0, 3, 0, 0, 0])).ok).toBe(false);
    expect(sniffFileType(zipSync({ "a.txt": strToU8("ahoj") })).ok).toBe(false);
  });

  it("odmítne prázdný soubor a binární nesmysl", () => {
    expect(sniffFileType(new Uint8Array()).ok).toBe(false);
    expect(sniffFileType(new Uint8Array([0, 1, 2, 3, 0, 0, 7, 8, 9, 0])).ok).toBe(false);
  });

  it("odmítne SVG (může obsahovat skript)", () => {
    expect(
      sniffFileType(strToU8('<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>')).ok,
    ).toBe(false);
  });

  it("spočítá strany PDF", () => {
    expect(pdfPageCount(fixture("vysledovka-2025.pdf"))).toBe(2);
    expect(pdfPageCount(fixture("rozvaha-2025.pdf"))).toBe(1);
  });
});

describe("XLSX → text", () => {
  it("převede list na řádky se středníky", () => {
    const { text, sheets } = xlsxToText(fixture("prehled-uveru.xlsx"));
    expect(sheets).toBe(1);
    expect(text).toContain("# List: Úvěry");
    expect(text).toContain("Zůstatek úvěrů celkem;;1430000");
    expect(text).toContain("Měsíční splátky celkem;;38400");
  });

  it("odmítne soubor, který není XLSX", () => {
    expect(() => xlsxToText(fixture("vysledovka-2025.pdf"))).toThrow();
  });
});

describe("kontrolní seznam dokumentů", () => {
  const codes = (items: ReturnType<typeof buildChecklist>) => items.map((i) => i.code);

  it("s.r.o.: závěrka, přiznání, výpisy; přehled úvěrů nepovinný", () => {
    const items = buildChecklist({ isNaturalPerson: false, taxRegime: null, purpose: "provoz" });
    expect(
      items
        .filter((i) => i.required)
        .map((i) => i.docType)
        .sort(),
    ).toEqual(["danove_priznani", "rozvaha", "vypis_z_uctu", "vysledovka"].sort());
    expect(items.find((i) => i.docType === "prehled_uveru")?.required).toBe(false);
  });

  it("OSVČ v paušální dani nepotřebuje daňové přiznání", () => {
    const items = buildChecklist({
      isNaturalPerson: true,
      taxRegime: "pausalni_dan",
      purpose: "provoz",
    });
    expect(items.some((i) => i.docType === "danove_priznani")).toBe(false);
    expect(items.some((i) => i.docType === "vypis_z_uctu" && i.required)).toBe(true);
  });

  it("OSVČ s daňovou evidencí potřebuje daňové přiznání", () => {
    const items = buildChecklist({
      isNaturalPerson: true,
      taxRegime: "danova_evidence",
      purpose: "provoz",
    });
    expect(items.some((i) => i.docType === "danove_priznani" && i.required)).toBe(true);
  });

  it("investice do stroje vyžaduje nabídku nebo fakturu", () => {
    const items = buildChecklist({ isNaturalPerson: false, taxRegime: null, purpose: "stroje" });
    expect(items.some((i) => i.docType === "nabidka_faktura" && i.required)).toBe(true);
    expect(
      buildChecklist({ isNaturalPerson: false, taxRegime: null, purpose: "provoz" }).some(
        (i) => i.docType === "nabidka_faktura",
      ),
    ).toBe(false);
  });

  it("každá položka vysvětluje, kde dokument získat, a kódy jsou unikátní", () => {
    const items = buildChecklist({ isNaturalPerson: false, taxRegime: null, purpose: "vozidla" });
    for (const item of items) expect(item.help.length).toBeGreaterThan(20);
    expect(new Set(codes(items)).size).toBe(items.length);
  });
});
