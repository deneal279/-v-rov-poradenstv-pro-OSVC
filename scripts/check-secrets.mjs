/**
 * Hledá tajné klíče (1) v klientských souborech po buildu (.next/static) a (2) v gitu (aktuální soubory i historie).
 * Spuštění: `npm run security:secrets` (po `npm run build`). Nenulový návratový kód = nález.
 */
import { execSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const PATTERNS = [
  ["Anthropic klíč", /sk-ant-[A-Za-z0-9_-]{20,}/],
  ["Supabase service role", /SUPABASE_SERVICE_ROLE_KEY\s*=\s*\S{20,}|"role"\s*:\s*"service_role"/],
  ["JWT", /eyJhbGciOi[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/],
  ["Soukromý klíč", /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/],
  ["Postgres URL s heslem", /postgres(ql)?:\/\/[^:\s/]+:[^@\s]{6,}@/],
  ["GitHub token", /gh[pousr]_[A-Za-z0-9]{30,}/],
  ["Vercel token", /\bvercel_[A-Za-z0-9]{20,}/],
];
const CLIENT_FORBIDDEN = [
  "ANTHROPIC_API_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "DATABASE_URL",
  "CRON_SECRET",
  "DEMO_SESSION_SECRET",
  "STORAGE_URL_SECRET",
];

let findings = 0;
const report = (where, what) => {
  findings++;
  console.error(`NÁLEZ: ${what} – ${where}`);
};

function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

if (existsSync(".next/static")) {
  for (const f of walk(".next/static").filter((f) => /\.(js|css|json|html)$/.test(f))) {
    const s = readFileSync(f, "utf8");
    for (const [name, re] of PATTERNS) if (re.test(s)) report(f, name);
    for (const v of CLIENT_FORBIDDEN)
      if (s.includes(v)) report(f, `název serverové proměnné ${v} v klientském kódu`);
  }
  console.log("Klientský kód (.next/static) zkontrolován.");
} else console.log("Přeskočeno: .next/static neexistuje (spusťte nejdřív build).");

const tracked = execSync("git ls-files", { encoding: "utf8" }).split("\n").filter(Boolean);
for (const f of tracked) {
  if (/^\.env(\.|$)/.test(f.split("/").pop()) && !f.endsWith(".env.example"))
    report(f, "soubor .env v gitu");
  if (
    !existsSync(f) ||
    statSync(f).size > 2_000_000 ||
    /\.(png|jpe?g|pdf|xlsx|woff2?|ttf)$/.test(f)
  )
    continue;
  const s = readFileSync(f, "utf8");
  for (const [name, re] of PATTERNS)
    if (re.test(s) && !f.startsWith("scripts/check-secrets") && !f.includes(".test."))
      report(f, name);
}
const history = execSync(
  "git log -p --all --no-color -- . ':(exclude)*.png' ':(exclude)*.pdf' ':(exclude)*.xlsx' ':(exclude)*.ttf' ':(exclude)*.woff2' ':(exclude)package-lock.json'",
  { encoding: "utf8", maxBuffer: 512 * 1024 * 1024 },
);
// Sleduje, do kterého souboru řádek diffu patří: testy a sám skener obsahují záměrně falešné klíče.
let currentFile = "";
for (const line of history.split("\n")) {
  if (line.startsWith("+++ ")) {
    currentFile = line.slice(4).replace(/^b\//, "");
    continue;
  }
  if (!line.startsWith("+") || /check-secrets|\.test\./.test(currentFile)) continue;
  for (const [name, re] of PATTERNS)
    if (re.test(line)) report(`historie gitu (${currentFile})`, `${name}: ${line.slice(0, 80)}`);
}
console.log(`Soubory v gitu a historie zkontrolovány (${tracked.length} souborů).`);
if (findings) process.exit(1);
console.log("Bez nálezů.");
