import "server-only";
import { rateLimit } from "../registries/deps";

/**
 * Limity pokusů (pevné okno v DB, platí napříč instancemi serveru).
 * RATE_LIMIT_FACTOR jen pro automatické testy (mnoho přihlášení ze stejného stroje); v produkci 1.
 */
export const LIMITS = {
  login_email: [10, "15 minutes"],
  login_ip: [60, "1 hour"],
  magic_email: [5, "1 hour"],
  magic_ip: [30, "1 hour"],
  register_ip: [10, "1 hour"],
  totp_user: [5, "5 minutes"],
  invite_ip: [20, "1 hour"],
  doc_retype_user: [30, "1 hour"],
  package_user: [20, "1 hour"],
  export_user: [10, "1 hour"],
} as const satisfies Record<string, readonly [number, string]>;

const factor = () => Math.max(1, Number(process.env.RATE_LIMIT_FACTOR ?? 1) || 1);

/** true = povoleno. Klíč bez hodnoty (např. neznámá IP) se nepočítá. */
export async function allow(name: keyof typeof LIMITS, key: string | null | undefined) {
  if (!key) return true;
  const [n, window] = LIMITS[name];
  return rateLimit(`${name}:${key.toLowerCase()}`, n * factor(), window);
}

export const TOO_MANY = "Příliš mnoho pokusů. Zkuste to prosím znovu za chvíli.";

/** Past na roboty: skryté pole, které člověk nevyplní. */
export const HONEYPOT_FIELD = "web_stranka";
export function isBot(formData: FormData) {
  return String(formData.get(HONEYPOT_FIELD) ?? "").trim() !== "";
}
