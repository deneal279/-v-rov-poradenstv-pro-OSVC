import "server-only";
import { cookies } from "next/headers";
import { signValue, verifyValue } from "@/lib/session-token";

/**
 * Demo pošta (SEC-24): prohlížeč vidí jen e-maily pro adresy, které v něm byly NOVĚ zaregistrované,
 * a pro přihlášeného uživatele. Adresu nejde „přidat“ žádostí o přihlašovací odkaz – jinak by šlo
 * převzít cizí účet (stačilo by znát e-mail).
 */
const COOKIE = "uv_demo_posta";

export async function mailboxEmails(): Promise<string[]> {
  const raw = verifyValue((await cookies()).get(COOKIE)?.value);
  try {
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list)
      ? list.filter((x): x is string => typeof x === "string").slice(0, 10)
      : [];
  } catch {
    return [];
  }
}

export async function rememberRegisteredEmail(email: string) {
  const list = [...new Set([email.toLowerCase(), ...(await mailboxEmails())])].slice(0, 10);
  (await cookies()).set(COOKIE, signValue(JSON.stringify(list)), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && !process.env.DEMO_INSECURE_COOKIES,
    path: "/",
    maxAge: 7 * 24 * 3600,
  });
}
