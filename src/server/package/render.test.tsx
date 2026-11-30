import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it, vi } from "vitest";
import { analyze, DEFAULT_ANALYSIS_CONFIG } from "@/lib/analysis";
import { healthy } from "@/lib/analysis/fixtures";
import { xlsxToText } from "@/lib/documents/xlsx";
import { repaymentPlan } from "@/lib/package/cashflow";

vi.mock("server-only", () => ({}));

const FIX = join(process.cwd(), "fixtures/dokumenty");

describe("PDF balíček", () => {
  it("sestaví hlavní část s obsahem, přílohy a číslování stran", async () => {
    const { renderPackagePdf } = await import("./render");
    const result = analyze(healthy, DEFAULT_ANALYSIS_CONFIG);
    const out = await renderPackagePdf(
      {
        version: 3,
        generatedAt: "2026-11-30T10:00:00Z",
        company: {
          name: "Pekárna Svoboda s.r.o.",
          ico: "27074358",
          dic: "CZ27074358",
          legalForm: "Společnost s ručením omezeným",
          address: "Pekařská 3, 779 00 Olomouc",
          foundedOn: "2015-04-01",
          isNaturalPerson: false,
          nace: ["10710"],
        },
        request: {
          purposeLabel: "Stroje a technologie",
          amount: 1_500_000,
          description: "Nová pec",
        },
        texts: {
          companySummary:
            "Pekárna Svoboda s.r.o. peče chléb a pečivo pro Olomoucko. Žluťoučký kůň úpěl ďábelské ódy.",
          purposeText: "Úvěr použijeme na novou etážovou pec.",
        },
        analysis: { result, input: healthy, rulesVersion: 1 },
        usage: [{ item: "Etážová pec EP-4 (bez DPH)", amount: 1_800_000 }],
        plan: {
          years: repaymentPlan({
            ebitda: 1_830_000,
            existingMonthly: 38_400,
            amount: 1_500_000,
            annualRate: 0.075,
            termMonths: 60,
          }),
          amount: 1_500_000,
          termMonths: 60,
          annualRate: 0.075,
          ebitda: 1_830_000,
          existingMonthly: 38_400,
        },
        esg: { answers: { e_energie: "ano", s_zamestnanci: "12" }, complete: false },
      },
      [
        {
          title: "Výkaz zisku a ztráty 2025",
          docType: "vysledovka",
          period: "2025",
          filename: "vysledovka-2025.pdf",
          mime: "application/pdf",
          bytes: new Uint8Array(readFileSync(join(FIX, "vysledovka-2025.pdf"))),
        },
        {
          title: "Výpis z účtu",
          docType: "vypis_z_uctu",
          period: "11/2026",
          filename: "vypis-foto-11-2026.png",
          mime: "image/png",
          bytes: new Uint8Array(readFileSync(join(FIX, "vypis-foto-11-2026.png"))),
        },
        {
          title: "Přehled úvěrů",
          docType: "prehled_uveru",
          period: null,
          filename: "prehled-uveru.xlsx",
          mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          bytes: new Uint8Array(readFileSync(join(FIX, "prehled-uveru.xlsx"))),
          text: xlsxToText(new Uint8Array(readFileSync(join(FIX, "prehled-uveru.xlsx")))).text,
        },
        {
          title: "Poškozené PDF",
          docType: "ostatni",
          period: null,
          filename: "rozbite.pdf",
          mime: "application/pdf",
          bytes: new TextEncoder().encode("%PDF-1.7 nesmysl"),
        },
      ],
    );
    const pdf = await PDFDocument.load(out.bytes);
    expect(pdf.getPageCount()).toBe(out.pageCount);
    expect(out.sections.firma).toBe(2);
    const order = ["firma", "ucel", "cashflow", "ukazatele", "esg", "prilohy"] as const;
    for (let i = 1; i < order.length; i++)
      expect(out.sections[order[i]]!).toBeGreaterThan(out.sections[order[i - 1]]!);
    expect(out.attachments[0].startPage).toBe(out.sections.prilohy! + 1);
    expect(out.attachments[1].startPage).toBe(out.attachments[0].startPage + 2);
    expect(out.pageCount).toBe(out.attachments[3].startPage + out.attachments[3].pages - 1);
    if (process.env.KEEP_PDF) writeFileSync(process.env.KEEP_PDF, out.bytes);
  }, 60_000);
});
