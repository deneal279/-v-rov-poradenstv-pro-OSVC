import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import {
  DEMO_SESSION_COOKIE,
  SESSION_MAX_AGE_S,
  homeForRole,
  signSession,
  verifySession,
  type AppRole,
} from "@/lib/session-token";
import { isDemo } from "../config";
import { getDb, type DbClaims } from "../db";
import { supabaseServer } from "./supabase";

export type { AppRole };

export type Session = {
  userId: string;
  email: string;
  role: AppRole;
  aal: "aal1" | "aal2";
  /** Má uživatel nastavené dvoufázové ověření? */
  mfaEnrolled: boolean;
};

const STAFF: AppRole[] = ["poradce", "admin"];

async function demoMfaEnrolled(userId: string) {
  const db = await getDb();
  const rows = await db.asSystem((sql) =>
    sql.query(
      "select 1 from demo_auth.mfa_factors where user_id = $1 and verified_at is not null",
      [userId],
    ),
  );
  return rows.length > 0;
}

/** Aktuální session, nebo null. Nikdy nevěří jen klientovi – role se ověřuje v DB. */
export async function getSession(): Promise<Session | null> {
  // Session závisí na čase (expirace) – vždy vyhodnotit při požadavku.
  await connection();
  if (isDemo) {
    const payload = verifySession((await cookies()).get(DEMO_SESSION_COOKIE)?.value);
    if (!payload) return null;
    const db = await getDb();
    const [profile] = await db.asSystem((sql) =>
      sql.query<{ app_role: AppRole; deleted_at: string | null }>(
        "select app_role, deleted_at from public.profiles where id = $1",
        [payload.uid],
      ),
    );
    if (!profile || profile.deleted_at) return null;
    return {
      userId: payload.uid,
      email: payload.email,
      role: profile.app_role,
      aal: payload.aal,
      mfaEnrolled: STAFF.includes(profile.app_role) ? await demoMfaEnrolled(payload.uid) : false,
    };
  }

  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  const db = await getDb();
  const [profile] = await db.asSystem((sql) =>
    sql.query<{ app_role: AppRole; deleted_at: string | null }>(
      "select app_role, deleted_at from public.profiles where id = $1",
      [claims.sub],
    ),
  );
  if (!profile || profile.deleted_at) return null;
  let mfaEnrolled = false;
  if (STAFF.includes(profile.app_role)) {
    const factors = await supabase.auth.mfa.listFactors();
    mfaEnrolled = (factors.data?.totp ?? []).some((f) => f.status === "verified");
  }
  return {
    userId: claims.sub,
    email: String(claims.email ?? ""),
    role: profile.app_role,
    aal: claims.aal === "aal2" ? "aal2" : "aal1",
    mfaEnrolled,
  };
}

export function dbClaims(session: Session): DbClaims {
  return { sub: session.userId, aal: session.aal };
}

/** Kam poslat přihlášeného pracovníka, který ještě nemá aal2. */
export function mfaPath(session: Session) {
  return session.mfaEnrolled ? "/prihlaseni/overeni" : "/prihlaseni/nastaveni-overeni";
}

/**
 * Serverová kontrola oprávnění – volá se v KAŽDÉ stránce aplikace i v KAŽDÉ Server Action.
 * Poradce a admin musí mít dvoufázové ověření (aal2).
 */
export async function requireSession(
  options: { roles?: AppRole[]; next?: string; allowWithoutMfa?: boolean } = {},
) {
  const session = await getSession();
  if (!session) {
    redirect(`/prihlaseni${options.next ? `?next=${encodeURIComponent(options.next)}` : ""}`);
  }
  if (options.roles && !options.roles.includes(session.role)) {
    redirect(homeForRole(session.role));
  }
  if (STAFF.includes(session.role) && session.aal !== "aal2" && !options.allowWithoutMfa) {
    redirect(mfaPath(session));
  }
  return session;
}

/** Varianta pro route handlery a akce, které nemají přesměrovávat. */
export class AuthError extends Error {
  constructor(
    public status: 401 | 403,
    message: string,
  ) {
    super(message);
  }
}

export async function assertSession(roles?: AppRole[]) {
  const session = await getSession();
  if (!session) throw new AuthError(401, "Nepřihlášený uživatel");
  if (roles && !roles.includes(session.role)) throw new AuthError(403, "Přístup odepřen");
  if (STAFF.includes(session.role) && session.aal !== "aal2")
    throw new AuthError(403, "Vyžadováno dvoufázové ověření");
  return session;
}

/** Demo: nastaví podepsanou session cookie. */
export async function setDemoSession(input: {
  userId: string;
  email: string;
  role: AppRole;
  aal: "aal1" | "aal2";
}) {
  const token = signSession({
    uid: input.userId,
    email: input.email,
    role: input.role,
    aal: input.aal,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_S,
  });
  (await cookies()).set(DEMO_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && !process.env.DEMO_INSECURE_COOKIES,
    path: "/",
    maxAge: SESSION_MAX_AGE_S,
  });
}

export async function clearSession() {
  if (isDemo) {
    (await cookies()).delete(DEMO_SESSION_COOKIE);
    return;
  }
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
}
