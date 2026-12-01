import { describe, expect, it } from "vitest";
import { crossSiteRejected } from "./csrf";
import { securityHeaders } from "./headers";

const get = (h: Array<{ key: string; value: string }>, k: string) =>
  h.find((x) => x.key === k)?.value ?? "";

describe("bezpečnostní hlavičky", () => {
  const prod = securityHeaders({
    dev: false,
    supabaseUrl: "https://abc.supabase.co",
    plausibleSrc: "https://plausible.io/js/script.js",
  });
  it("obsahují CSP, HSTS, X-Frame-Options, Referrer-Policy, Permissions-Policy", () => {
    for (const k of [
      "Content-Security-Policy",
      "Strict-Transport-Security",
      "X-Frame-Options",
      "Referrer-Policy",
      "Permissions-Policy",
      "X-Content-Type-Options",
    ])
      expect(get(prod, k)).not.toBe("");
  });
  it("CSP: bez eval v produkci, žádné objekty, rámování jen vlastní web, připojení jen na známé hosty", () => {
    const csp = get(prod, "Content-Security-Policy");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'self'");
    expect(csp).toContain(
      "connect-src 'self' https://abc.supabase.co wss://abc.supabase.co https://plausible.io",
    );
    expect(csp).toContain("frame-src 'self' https://abc.supabase.co");
  });
  it("ve vývoji povolí eval a websockety pro obnovu stránky", () => {
    const csp = get(securityHeaders({ dev: true }), "Content-Security-Policy");
    expect(csp).toContain("'unsafe-eval'");
    expect(csp).toContain("ws:");
    expect(csp).not.toContain("upgrade-insecure-requests");
  });
});

describe("CSRF – kontrola původu u API", () => {
  const req = (method: string, path: string, headers: Record<string, string>) => ({
    method,
    nextUrl: { pathname: path },
    headers: new Headers(headers),
  });
  it("pustí GET a POST ze stejného webu", () => {
    expect(crossSiteRejected(req("GET", "/api/dokumenty", {}))).toBe(false);
    expect(
      crossSiteRejected(
        req("POST", "/api/dokumenty", { origin: "https://app.cz", host: "app.cz" }),
      ),
    ).toBe(false);
  });
  it("odmítne POST z cizího webu nebo bez Origin", () => {
    expect(
      crossSiteRejected(
        req("POST", "/api/dokumenty", { origin: "https://zly.cz", host: "app.cz" }),
      ),
    ).toBe(true);
    expect(crossSiteRejected(req("POST", "/api/dokumenty", { host: "app.cz" }))).toBe(true);
    expect(
      crossSiteRejected(req("DELETE", "/api/dokumenty/1", { origin: "null", host: "app.cz" })),
    ).toBe(true);
  });
  it("cron má vlastní tajný klíč", () => {
    expect(crossSiteRejected(req("POST", "/api/cron/zpracuj-ulohy", {}))).toBe(false);
  });
});
