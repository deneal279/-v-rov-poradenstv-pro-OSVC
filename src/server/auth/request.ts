import "server-only";
import { isIP } from "node:net";
import { headers } from "next/headers";

/** IP a user agent klienta pro záznam souhlasů a audit. */
export async function requestMeta() {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  const candidate = forwarded || h.get("x-real-ip") || null;
  const ip = candidate && isIP(candidate) ? candidate : null;
  return { ip, userAgent: h.get("user-agent")?.slice(0, 500) ?? null };
}
