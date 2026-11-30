// Kontrola obsahu článků: počet slov (cíl 1 200–1 800) a počet značek [OVĚŘIT] / [DOPLNIT].
// Spuštění: npm run content:check  (značky jsou blokátor před spuštěním webu)
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dir = join(process.cwd(), "src/content/clanky");
let failed = false;
for (const file of readdirSync(dir).filter((f) => f.endsWith(".mdx"))) {
  const raw = readFileSync(join(dir, file), "utf8");
  const text = raw
    .replace(/<[^>]+>/g, " ")
    .replace(/\[(OVĚŘIT|DOPLNIT)[^\]]*\]/g, " ")
    .replace(/[#*_|>\-[\]()`]/g, " ");
  const words = text.split(/\s+/).filter((w) => /\p{L}/u.test(w)).length;
  const verify = (raw.match(/\[OVĚŘIT/g) ?? []).length;
  const fill = (raw.match(/\[DOPLNIT/g) ?? []).length;
  const ok = words >= 1200 && words <= 1800;
  if (!ok) failed = true;
  console.log(
    `${ok ? "✓" : "✗"} ${file.padEnd(36)} ${String(words).padStart(5)} slov   [OVĚŘIT] ${verify}   [DOPLNIT] ${fill}`,
  );
}
process.exit(failed ? 1 : 0);
