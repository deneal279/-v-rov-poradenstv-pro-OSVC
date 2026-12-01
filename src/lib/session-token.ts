import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Podepsaný token session pro DEMO režim (HMAC-SHA256). Používá ho proxy i server.
 * Na produkci session spravuje Supabase Auth (JWT v cookies přes @supabase/ssr).
 */
export type AppRole = "firma" | "poradce" | "admin";
export type SessionPayload = {
  uid: string;
  email: string;
  role: AppRole;
  aal: "aal1" | "aal2";
  exp: number;
};

export const DEMO_SESSION_COOKIE = "uv_demo_session";
export const SESSION_MAX_AGE_S = 8 * 60 * 60;

/**
 * Podpisový klíč demo session. Záložní hodnota je veřejná (v repozitáři) – smí se použít jen při
 * lokálním vývoji. V produkčním běhu (i u veřejného dema) musí být nastavený vlastní náhodný klíč,
 * jinak by šlo podvrhnout přihlášení za libovolný účet (SEC-03).
 */
function secret() {
  const own = process.env.DEMO_SESSION_SECRET;
  if (own && own.length >= 32) return own;
  if (process.env.NODE_ENV === "production")
    throw new Error("DEMO_SESSION_SECRET musí mít aspoň 32 znaků");
  if (process.env.DEMO_MODE === "true") return "demo-jen-pro-ukazku-nepouzivat-v-produkci";
  throw new Error("DEMO_SESSION_SECRET není nastaven");
}

const b64 = (s: string) => Buffer.from(s).toString("base64url");

export function signSession(payload: SessionPayload) {
  const body = b64(JSON.stringify(payload));
  const sig = createHmac("sha256", secret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifySession(token: string | undefined | null): SessionPayload | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", secret()).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString()) as SessionPayload;
    return payload.exp > Date.now() / 1000 ? payload : null;
  } catch {
    return null;
  }
}

/** Kam patří uživatel podle role (výchozí stránka). */
export function homeForRole(role: AppRole) {
  return role === "admin" ? "/admin" : role === "poradce" ? "/poradce" : "/firma";
}

/** Bezpečné „next“ – jen relativní cesta v rámci webu (ochrana před open redirect). */
export function safeNext(next: string | null | undefined, fallback: string) {
  // Jen relativní cesta v rámci aplikace. Prohlížeče z URL odstraňují tabulátory a konce řádků
  // („/\t/evil.cz“ → „//evil.cz“), proto bílé a řídicí znaky i zpětná lomítka odmítáme úplně.
  if (!next || next.length > 512 || !/^\/(?![/\\])[^\s\\\u0000-\u001f\u007f]*$/.test(next))
    return fallback;
  try {
    const url = new URL(next, "https://aplikace.invalid");
    if (url.origin !== "https://aplikace.invalid") return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}

/** Obecný podpis krátké hodnoty (např. seznam adres demo pošty v cookie). */
export function signValue(value: string) {
  const body = b64(value);
  return `${body}.${createHmac("sha256", secret()).update(`val:${body}`).digest("base64url")}`;
}
export function verifyValue(token: string | undefined | null): string | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", secret()).update(`val:${body}`).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return Buffer.from(body, "base64url").toString();
}
