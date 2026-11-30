import { createHmac, timingSafeEqual } from "node:crypto";

/** Krátkodobý podepsaný odkaz na soubor (demo úložiště). Na produkci podepisuje Supabase Storage. */
type Payload = { p: string; exp: number; d?: string };

function secret() {
  const value =
    process.env.STORAGE_URL_SECRET ??
    process.env.DEMO_SESSION_SECRET ??
    (process.env.DEMO_MODE === "true" || process.env.NODE_ENV === "test"
      ? "demo-soubory-jen-pro-ukazku"
      : "");
  if (!value) throw new Error("STORAGE_URL_SECRET není nastaven");
  return value;
}

export function signFileToken(
  path: string,
  ttlSeconds: number,
  download?: string,
  now = Date.now(),
) {
  const payload: Payload = {
    p: path,
    exp: Math.floor(now / 1000) + ttlSeconds,
    ...(download ? { d: download } : {}),
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", secret()).update(`file:${body}`).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyFileToken(token: string, now = Date.now()): Payload | null {
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", secret()).update(`file:${body}`).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString()) as Payload;
    return payload.exp > now / 1000 ? payload : null;
  } catch {
    return null;
  }
}
