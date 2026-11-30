import { strFromU8, unzipSync } from "fflate";
import { XMLParser } from "fast-xml-parser";

/**
 * XLSX → text (CSV po listech) pro model. Bez maker a vzorců – jen uložené hodnoty.
 * Limity chrání před „zip bombou“: max. 5 listů, 2 000 řádků, 50 sloupců.
 */
const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  parseTagValue: false,
  isArray: (n) => ["si", "row", "c", "sheet", "r"].includes(n),
});
const MAX_UNCOMPRESSED = 20 * 1024 * 1024;

function colIndex(ref: string) {
  const letters = ref.replace(/\d+/g, "");
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

function textOf(node: unknown): string {
  if (node == null) return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  const obj = node as Record<string, unknown>;
  if ("#text" in obj) return String(obj["#text"]);
  if ("t" in obj) return textOf(obj.t);
  if ("r" in obj) return textOf(obj.r);
  return "";
}

const csvCell = (v: string) => (/[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export function xlsxToText(bytes: Uint8Array): { text: string; sheets: number } {
  let total = 0;
  const files = unzipSync(bytes, {
    filter: (f) => {
      total += f.originalSize;
      if (total > MAX_UNCOMPRESSED) throw new Error("Soubor je po rozbalení příliš velký.");
      return (
        f.name === "xl/workbook.xml" ||
        f.name === "xl/sharedStrings.xml" ||
        /^xl\/worksheets\/sheet\d+\.xml$/.test(f.name)
      );
    },
  });
  const shared = files["xl/sharedStrings.xml"]
    ? ((parser.parse(strFromU8(files["xl/sharedStrings.xml"])).sst?.si ?? []) as unknown[]).map(
        textOf,
      )
    : [];
  const workbook = parser.parse(strFromU8(files["xl/workbook.xml"]));
  const sheetNames: string[] = (workbook.workbook?.sheets?.sheet ?? []).map(
    (s: Record<string, string>) => s["@_name"],
  );
  const sheetFiles = Object.keys(files)
    .filter((n) => n.startsWith("xl/worksheets/"))
    .sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]))
    .slice(0, 5);

  const parts = sheetFiles.map((name, i) => {
    const sheet = parser.parse(strFromU8(files[name]));
    const rows = (
      (sheet.worksheet?.sheetData?.row ?? []) as Array<{ c?: Array<Record<string, unknown>> }>
    ).slice(0, 2000);
    const lines = rows.map((row) => {
      const cells: string[] = [];
      for (const c of row.c ?? []) {
        const idx = Math.min(colIndex(String(c["@_r"] ?? "A1")), 49);
        const type = c["@_t"];
        const raw = type === "inlineStr" ? textOf(c.is) : textOf(c.v);
        cells[idx] = type === "s" ? (shared[Number(raw)] ?? "") : raw;
      }
      return Array.from(cells, (v) => csvCell(v ?? "")).join(";");
    });
    return `# List: ${sheetNames[i] ?? `List ${i + 1}`}\n${lines.join("\n")}`;
  });
  return { text: parts.join("\n\n"), sheets: parts.length };
}
