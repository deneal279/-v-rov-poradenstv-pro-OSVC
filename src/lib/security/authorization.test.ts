import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Statická pojistka: každá Server Action a každý API handler musí na serveru ověřit uživatele
 * (requireSession/assertSession) – nebo být na seznamu veřejných vstupů s důvodem.
 */
const ROOT = join(process.cwd(), "src/app");
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}
const all = files(ROOT);

/** Veřejné vstupy (bez přihlášení) – každý s vlastní ochranou. */
const PUBLIC_ACTIONS: Record<string, string> = {
  registerAction: "registrace – limit na IP a e-mail, past na roboty, Zod",
  loginWithLinkAction: "přihlášení odkazem – limit, stejná odpověď (bez výčtu účtů)",
  loginWithPasswordAction: "přihlášení heslem – limit na e-mail a IP",
  signOutAction: "odhlášení",
  acceptInviteAction: "aktivace pozvánky – jednorázový token, limit na IP",
  demoSignInAsAction: "jen v demo režimu (isDemo), poradce/admin stejně musí zadat 2FA",
};
const PUBLIC_ROUTES: Record<string, string> = {
  "api/soubory/[token]/route.ts": "podepsaný token s platností 60 s (HMAC), jen demo",
  "api/demo/vzory/[name]/route.ts": "jen demo, pevný seznam fiktivních souborů",
  "api/cron/zpracuj-ulohy/route.ts": "CRON_SECRET (porovnání v konstantním čase)",
  "auth/callback/route.ts": "výměna kódu Supabase, bezpečné přesměrování safeNext",
  "auth/potvrzeni/route.ts": "ověření tokenu Supabase, bezpečné přesměrování",
  "api/udalosti/route.ts":
    "anonymní krok trychtýře: pevná událost (Zod), limit na IP, kontrola původu",
  "api/chyby/route.ts": "chyby z prohlížeče do Sentry: Zod, limit na IP, bez dat formulářů",
  "api/zdravi/route.ts": "stav pro uptime monitoring, bez dat",
  "api/ares/[ico]/route.ts":
    "veřejné vyhledání v ARES pro kalkulačku: platné IČO, limit na IP, cache, jen veřejný výřez",
  "api/banky/route.ts":
    "veřejný přehled bank: jen čtení, jen veřejné sloupce přes public_bank_catalog(), limit na IP",
};

function exportedFunctions(src: string) {
  const out: Array<{ name: string; body: string }> = [];
  const re = /export async function (\w+)\s*\(/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    const start = src.indexOf("{", src.indexOf(")", m.index));
    let depth = 0;
    let i = start;
    for (; i < src.length; i++) {
      if (src[i] === "{") depth++;
      else if (src[i] === "}" && --depth === 0) break;
    }
    out.push({ name: m[1], body: src.slice(start, i) });
  }
  return out;
}

describe("autorizace na serveru", () => {
  const actionFiles = all.filter(
    (f) => f.endsWith(".ts") && /^["']use server["']/.test(readFileSync(f, "utf8").trimStart()),
  );
  const routeFiles = all.filter((f) => /route\.tsx?$/.test(f));

  it("našel všechny vstupy", () => {
    expect(actionFiles.length).toBeGreaterThanOrEqual(8);
    expect(routeFiles.length).toBeGreaterThanOrEqual(10);
  });

  it("každá Server Action ověřuje uživatele (nebo je veřejná s důvodem)", () => {
    const missing: string[] = [];
    for (const f of actionFiles)
      for (const fn of exportedFunctions(readFileSync(f, "utf8")))
        if (!/requireSession\(|assertSession\(/.test(fn.body) && !PUBLIC_ACTIONS[fn.name])
          missing.push(`${relative(ROOT, f)}: ${fn.name}`);
    expect(missing).toEqual([]);
  });

  it("každý API handler ověřuje uživatele (nebo je veřejný s vlastní ochranou)", () => {
    const missing: string[] = [];
    for (const f of routeFiles) {
      const rel = relative(ROOT, f);
      if (PUBLIC_ROUTES[rel]) continue;
      for (const fn of exportedFunctions(readFileSync(f, "utf8")))
        if (
          /^(GET|POST|PUT|PATCH|DELETE)$/.test(fn.name) &&
          !/assertSession\(|requireSession\(/.test(fn.body)
        )
          missing.push(`${rel}: ${fn.name}`);
    }
    expect(missing).toEqual([]);
  });

  it("vstupy ze Server Actions se validují (Zod nebo pevný seznam)", () => {
    const unvalidated: string[] = [];
    for (const f of actionFiles) {
      const src = readFileSync(f, "utf8");
      for (const fn of exportedFunctions(src)) {
        const takesInput = /formData|FormData|\(\s*\w+:\s*string/.test(
          src.slice(src.indexOf(`function ${fn.name}`), src.indexOf(`function ${fn.name}`) + 300),
        );
        if (
          takesInput &&
          !/\.parse\(|safeParse\(|z\.|isDocType|isValidIco\(|saveRulesDraft\(|=== "ano"|DEMO_ACCOUNTS\.find|safeNext\(/.test(
            fn.body,
          ) &&
          !["signOutAction"].includes(fn.name)
        )
          unvalidated.push(`${relative(ROOT, f)}: ${fn.name}`);
      }
    }
    expect(unvalidated).toEqual([]);
  });

  it("veřejné trasy, které vrací soubory, kontrolují demo režim nebo podpis", () => {
    expect(readFileSync(join(ROOT, "api/soubory/[token]/route.ts"), "utf8")).toMatch(
      /verifyFileToken/,
    );
    expect(readFileSync(join(ROOT, "api/demo/vzory/[name]/route.ts"), "utf8")).toMatch(/isDemo/);
    expect(readFileSync(join(ROOT, "api/cron/zpracuj-ulohy/route.ts"), "utf8")).toMatch(
      /timingSafeEqual/,
    );
  });
});
