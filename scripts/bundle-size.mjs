/**
 * Analýza velikosti JavaScriptu po buildu: celkový objem (gzip), největší soubory a rozpočet.
 * Spuštění: npm run build && npm run bundle:size. Nenulový kód = překročený rozpočet.
 * Podrobná vizualizace: `npx next experimental-analyze` (Turbopack).
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

/** Rozpočty v kB (gzip). [DOPLNIT po měření na produkci] */
const BUDGET = { totalKb: 1100, largestChunkKb: 160 };

function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const files = walk(".next/static").filter((f) => f.endsWith(".js"));
const rows = files
  .map((f) => ({
    file: f.replace(".next/static/", ""),
    raw: statSync(f).size,
    gzip: gzipSync(readFileSync(f)).length,
  }))
  .sort((a, b) => b.gzip - a.gzip);
const kb = (n) => Math.round((n / 1024) * 10) / 10;
const total = rows.reduce((s, r) => s + r.gzip, 0);
console.log(
  `JavaScript celkem: ${kb(total)} kB gzip (${rows.length} souborů), rozpočet ${BUDGET.totalKb} kB`,
);
console.log("Největší soubory:");
for (const r of rows.slice(0, 10)) console.log(`  ${String(kb(r.gzip)).padStart(7)} kB  ${r.file}`);
writeFileSync(
  ".next/bundle-size.json",
  JSON.stringify(
    { totalKb: kb(total), files: rows.slice(0, 30).map((r) => ({ ...r, gzipKb: kb(r.gzip) })) },
    null,
    2,
  ),
);
const problems = [];
if (kb(total) > BUDGET.totalKb) problems.push(`celkem ${kb(total)} kB > ${BUDGET.totalKb} kB`);
if (rows[0] && kb(rows[0].gzip) > BUDGET.largestChunkKb)
  problems.push(`největší soubor ${kb(rows[0].gzip)} kB > ${BUDGET.largestChunkKb} kB`);
if (problems.length) {
  console.error(`Překročený rozpočet: ${problems.join("; ")}`);
  process.exit(1);
}
console.log("V rozpočtu.");
