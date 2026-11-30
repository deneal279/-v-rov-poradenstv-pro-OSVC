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

function secret() {
  const value =
    process.env.DEMO_SESSION_SECRET ??
    (process.env.DEMO_MODE === "true" ? "demo-jen-pro-ukazku-nepouzivat-v-produkci" : "");
  if (!value) throw new Error("DEMO_SESSION_SECRET není nastaven");
  return value;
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
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\"))
    return fallback;
  return next;
}
