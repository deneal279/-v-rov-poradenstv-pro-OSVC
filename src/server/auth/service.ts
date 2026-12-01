import "server-only";
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { site } from "@/config/site";
import { appUrl, isDemo } from "../config";
import { getDb } from "../db";
import { sendEmail } from "../email";
import { clearSession, setDemoSession, type AppRole, type Session } from "./session";
import { supabaseAdmin, supabaseServer } from "./supabase";
import { generateTotpSecret, matchTotpStep, otpauthUri } from "./totp";

/**
 * Přihlašovací služba. Stejné rozhraní pro demo (PGlite + falešná pošta) a produkci (Supabase Auth).
 * Žádná funkce tady nekontroluje role volajícího – to dělají akce přes requireSession/assertSession.
 */

const scrypt = promisify(scryptCb) as (
  password: string,
  salt: Buffer,
  keylen: number,
) => Promise<Buffer>;
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const token = () => randomBytes(32).toString("base64url");

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

async function checkPassword(password: string, stored: string | null) {
  if (!stored?.startsWith("scrypt$")) return false;
  const [, salt, hash] = stored.split("$");
  const computed = await scrypt(password, Buffer.from(salt, "base64"), 64);
  const expected = Buffer.from(hash, "base64");
  return expected.length === computed.length && timingSafeEqual(expected, computed);
}

type UserRow = { id: string; email: string; encrypted_password: string | null; app_role: AppRole };

export async function findUserByEmail(email: string) {
  const db = await getDb();
  const [user] = await db.asSystem((sql) =>
    sql.query<UserRow>(
      `select u.id, u.email, u.encrypted_password, p.app_role
         from auth.users u join public.profiles p on p.id = u.id
        where lower(u.email) = lower($1) and p.deleted_at is null`,
      [email],
    ),
  );
  return user ?? null;
}

/* ------------------------------------------------------------------ */
/* Registrace a magic link                                             */
/* ------------------------------------------------------------------ */

export type PendingRegistration = {
  email: string;
  fullName: string | null;
  phone: string | null;
  consents: { versionId: string; granted: boolean }[];
  ip: string | null;
  userAgent: string | null;
};

/** Uloží souhlasy z formuláře (s IP a časem odeslání) do potvrzení e-mailu. */
export async function savePendingRegistration(input: PendingRegistration) {
  const db = await getDb();
  await db.asSystem((sql) =>
    sql.query(
      `insert into private.pending_registrations (email, full_name, phone, consents, ip, user_agent)
       values ($1, $2, $3, $4::jsonb, $5::inet, $6)`,
      [
        input.email.toLowerCase(),
        input.fullName,
        input.phone,
        JSON.stringify(
          input.consents.map((c) => ({ version_id: c.versionId, granted: c.granted })),
        ),
        input.ip,
        input.userAgent,
      ],
    ),
  );
}

/** Pošle přihlašovací odkaz. U nového e-mailu tím zároveň vznikne účet (firma). */
export async function sendMagicLink(email: string, next: string) {
  if (isDemo) {
    const raw = token();
    const db = await getDb();
    await db.asSystem((sql) =>
      sql.query(
        "insert into demo_auth.magic_links (token_hash, email, redirect_to) values ($1, $2, $3)",
        [sha256(raw), email.toLowerCase(), next],
      ),
    );
    const link = `${appUrl}/auth/potvrzeni?token=${raw}`;
    await sendEmail({
      to: email,
      subject: `Přihlášení do služby ${site.name}`,
      body: `Dobrý den,\n\npro přihlášení klikněte na odkaz níže. Platí 1 hodinu a jde použít jen jednou.\n\n${link}\n\nPokud jste o přihlášení nežádali, e-mail ignorujte.`,
      link,
    });
    return;
  }
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: `${appUrl}/auth/callback?next=${encodeURIComponent(next)}`,
      shouldCreateUser: true,
    },
  });
  if (error) throw new Error(error.message);
}

/** Demo: dokončí přihlášení z odkazu v e-mailu. Vrací přesměrování. */
export async function completeDemoMagicLink(raw: string) {
  const db = await getDb();
  const link = await db.asSystem(async (sql) => {
    const [row] = await sql.query<{ email: string; redirect_to: string }>(
      `update demo_auth.magic_links set used_at = now()
        where token_hash = $1 and used_at is null and expires_at > now()
        returning email, redirect_to`,
      [sha256(raw)],
    );
    return row ?? null;
  });
  if (!link) return null;

  let user = await findUserByEmail(link.email);
  if (!user) {
    const pending = await latestPending(link.email);
    await db.asSystem((sql) =>
      sql.query(
        "insert into auth.users (email, email_confirmed_at, raw_user_meta_data) values ($1, now(), $2::jsonb)",
        [
          link.email,
          JSON.stringify({ full_name: pending?.full_name ?? null, phone: pending?.phone ?? null }),
        ],
      ),
    );
    user = await findUserByEmail(link.email);
  }
  if (!user) return null;
  await setDemoSession({ userId: user.id, email: user.email, role: user.app_role, aal: "aal1" });
  await afterSignIn(user.id, user.email);
  return { userId: user.id, role: user.app_role, next: link.redirect_to };
}

async function latestPending(email: string) {
  const db = await getDb();
  const [row] = await db.asSystem((sql) =>
    sql.query<{
      id: string;
      full_name: string | null;
      phone: string | null;
      consents: { version_id: string; granted: boolean }[];
      ip: string | null;
      user_agent: string | null;
    }>(
      `select id, full_name, phone, consents, host(ip) as ip, user_agent from private.pending_registrations
        where lower(email) = lower($1) and expires_at > now() order by created_at desc limit 1`,
      [email],
    ),
  );
  return row ?? null;
}

/**
 * Po každém přihlášení: zapíše souhlasy z rozpracované registrace (s původní IP a časem),
 * doplní jméno a telefon, zaloguje přihlášení.
 */
export async function afterSignIn(userId: string, email: string) {
  const pending = await latestPending(email);
  const db = await getDb();
  await db.asSystem(async (sql) => {
    if (pending) {
      for (const consent of pending.consents) {
        await sql.query(
          `insert into public.consents (profile_id, consent_version_id, granted, ip, user_agent, source)
           values ($1, $2, $3, $4::inet, $5, 'registrace')`,
          [userId, consent.version_id, consent.granted, pending.ip, pending.user_agent],
        );
      }
      await sql.query(
        `update public.profiles set full_name = coalesce(full_name, $2), phone = coalesce(phone, $3) where id = $1`,
        [userId, pending.full_name, pending.phone],
      );
      await sql.query("delete from private.pending_registrations where lower(email) = lower($1)", [
        email,
      ]);
    }
    await sql.query(
      "insert into public.audit_log (actor_id, actor_role, action, entity_type, entity_id) values ($1, (select app_role from public.profiles where id = $1), 'auth.login', 'profiles', $1)",
      [userId],
    );
  });
}

/* ------------------------------------------------------------------ */
/* Heslo                                                               */
/* ------------------------------------------------------------------ */

export type SignInResult =
  { ok: true; userId: string; role: AppRole } | { ok: false; message: string };

export async function signUpWithPassword(input: {
  email: string;
  password: string;
  fullName: string;
  phone: string | null;
}): Promise<SignInResult | { ok: "confirm_email" }> {
  if (isDemo) {
    if (await findUserByEmail(input.email)) {
      // SEC-23: neprozradit, že účet existuje – majiteli pošleme přihlašovací odkaz, odpověď je jako u nového účtu s potvrzením.
      await sendMagicLink(input.email, "/firma");
      return { ok: "confirm_email" };
    }
    const db = await getDb();
    await db.asSystem(async (sql) =>
      sql.query(
        "insert into auth.users (email, encrypted_password, email_confirmed_at, raw_user_meta_data) values ($1, $2, now(), $3::jsonb)",
        [
          input.email.toLowerCase(),
          await hashPassword(input.password),
          JSON.stringify({ full_name: input.fullName, phone: input.phone }),
        ],
      ),
    );
    const user = (await findUserByEmail(input.email))!;
    await setDemoSession({ userId: user.id, email: user.email, role: user.app_role, aal: "aal1" });
    await afterSignIn(user.id, user.email);
    return { ok: true, userId: user.id, role: user.app_role };
  }
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      data: { full_name: input.fullName, phone: input.phone },
      emailRedirectTo: `${appUrl}/auth/callback?next=/firma/pruvodce/ico`,
    },
  });
  if (error)
    return {
      ok: false,
      message: "Registrace se nepovedla. Zkuste to prosím znovu, nebo použijte přihlašovací odkaz.",
    };
  if (!data.session || !data.user) return { ok: "confirm_email" };
  await afterSignIn(data.user.id, input.email);
  return { ok: true, userId: data.user.id, role: "firma" };
}

export async function signInWithPassword(email: string, password: string): Promise<SignInResult> {
  const failure = {
    ok: false as const,
    message: "E-mail nebo heslo nesedí. Zkuste to znovu, nebo si pošlete přihlašovací odkaz.",
  };
  if (isDemo) {
    const user = await findUserByEmail(email);
    // Kontrolu hesla děláme i pro neexistující účet (stejná doba odpovědi).
    const valid = await checkPassword(password, user?.encrypted_password ?? "scrypt$AAAA$AAAA");
    if (!user || !valid) return failure;
    await setDemoSession({ userId: user.id, email: user.email, role: user.app_role, aal: "aal1" });
    await afterSignIn(user.id, user.email);
    return { ok: true, userId: user.id, role: user.app_role };
  }
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) return failure;
  await afterSignIn(data.user.id, email);
  const user = await findUserByEmail(email);
  return { ok: true, userId: data.user.id, role: user?.app_role ?? "firma" };
}

export async function signOut() {
  await clearSession();
}

/* ------------------------------------------------------------------ */
/* Dvoufázové ověření (TOTP)                                           */
/* ------------------------------------------------------------------ */

export type TotpEnrollment = { factorId: string; secret: string; uri: string };

export async function enrollTotp(session: Session): Promise<TotpEnrollment> {
  if (isDemo) {
    const secret = generateTotpSecret();
    const db = await getDb();
    await db.asSystem((sql) =>
      sql.query(
        `insert into demo_auth.mfa_factors (user_id, secret) values ($1, $2)
         on conflict (user_id) do update set secret = excluded.secret, verified_at = null
         where demo_auth.mfa_factors.verified_at is null`,
        [session.userId, secret],
      ),
    );
    const [row] = await db.asSystem((sql) =>
      sql.query<{ secret: string; verified_at: string | null }>(
        "select secret, verified_at from demo_auth.mfa_factors where user_id = $1",
        [session.userId],
      ),
    );
    if (row.verified_at) throw new Error("Dvoufázové ověření už máte nastavené.");
    return {
      factorId: session.userId,
      secret: row.secret,
      uri: otpauthUri(row.secret, session.email, site.name),
    };
  }
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: "Aplikace",
  });
  if (error || !data) throw new Error("Nepodařilo se připravit dvoufázové ověření.");
  return { factorId: data.id, secret: data.totp.secret, uri: data.totp.uri };
}

/** Ověří kód z aplikace: dokončí nastavení i přihlášení → session aal2. */
export async function verifyTotpCode(
  session: Session,
  code: string,
  factorId?: string,
): Promise<boolean> {
  if (isDemo) {
    const db = await getDb();
    const [row] = await db.asSystem((sql) =>
      sql.query<{ secret: string }>("select secret from demo_auth.mfa_factors where user_id = $1", [
        session.userId,
      ]),
    );
    if (!row) return false;
    const step = matchTotpStep(row.secret, code);
    if (step === null) return false;
    // SEC-25: kód je jednorázový – krok musí být novější než poslední použitý (atomicky).
    if (process.env.TOTP_REPLAY_PROTECTION !== "off") {
      const fresh = await db.asSystem((sql) =>
        sql.query(
          "update demo_auth.mfa_factors set last_step = $2 where user_id = $1 and (last_step is null or last_step < $2) returning 1",
          [session.userId, step],
        ),
      );
      if (!fresh.length) return false;
    }
    await db.asSystem(async (sql) => {
      await sql.query(
        "update demo_auth.mfa_factors set verified_at = coalesce(verified_at, now()) where user_id = $1",
        [session.userId],
      );
      await sql.query(
        "insert into public.audit_log (actor_id, actor_role, action, entity_type, entity_id) values ($1, $2, 'auth.mfa_verified', 'profiles', $1)",
        [session.userId, session.role],
      );
    });
    await setDemoSession({
      userId: session.userId,
      email: session.email,
      role: session.role,
      aal: "aal2",
    });
    return true;
  }
  const supabase = await supabaseServer();
  let id = factorId;
  if (!id) {
    const factors = await supabase.auth.mfa.listFactors();
    id =
      factors.data?.totp.find((f) => f.status === "verified")?.id ??
      factors.data?.all.find((f) => f.factor_type === "totp")?.id;
  }
  if (!id) return false;
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: id, code });
  return !error;
}

/* ------------------------------------------------------------------ */
/* Pozvánky (poradci, admini)                                          */
/* ------------------------------------------------------------------ */

const INVITE_TTL_DAYS = 7;

/** Vytvoří pozvánku. Volá se jako admin (RLS pustí jen admina s aal2). Vrací odkaz. */
export async function createInvitation(
  admin: Session,
  input: { email: string; role: "poradce" | "admin"; organizationId: string | null },
) {
  const raw = token();
  const db = await getDb();
  await db.asUser({ sub: admin.userId, aal: admin.aal }, (sql) =>
    sql.query(
      `insert into public.invitations (email, role, organization_id, token_hash, invited_by, expires_at)
       values ($1, $2, $3, $4, $5, now() + make_interval(days => $6))`,
      [
        input.email.toLowerCase(),
        input.role,
        input.organizationId,
        sha256(raw),
        admin.userId,
        INVITE_TTL_DAYS,
      ],
    ),
  );
  const link = `${appUrl}/pozvanka/${raw}`;
  await sendEmail({
    to: input.email,
    subject: `Pozvánka do služby ${site.name}`,
    body: `Dobrý den,\n\nbyli jste pozváni jako ${input.role === "admin" ? "administrátor" : "poradce"}. Účet si aktivujete na odkazu níže (platí ${INVITE_TTL_DAYS} dní). Při aktivaci si nastavíte heslo a dvoufázové ověření.\n\n${link}`,
    link,
  });
  return link;
}

export async function findInvitation(raw: string) {
  const db = await getDb();
  const [row] = await db.asSystem((sql) =>
    sql.query<{ id: string; email: string; role: "poradce" | "admin" }>(
      `select id, email, role from public.invitations
        where token_hash = $1 and accepted_at is null and revoked_at is null and expires_at > now()`,
      [sha256(raw)],
    ),
  );
  return row ?? null;
}

/** Přijetí pozvánky: vznikne účet s rolí z pozvánky (přiřadí databázový trigger). */
export async function acceptInvitation(
  raw: string,
  input: { fullName: string; password: string },
): Promise<SignInResult> {
  const invitation = await findInvitation(raw);
  if (!invitation)
    return {
      ok: false,
      message: "Pozvánka je neplatná nebo vypršela. Požádejte administrátora o novou.",
    };
  if (await findUserByEmail(invitation.email)) {
    return { ok: false, message: "Účet s tímto e-mailem už existuje. Kontaktujte administrátora." };
  }
  if (isDemo) {
    const db = await getDb();
    await db.asSystem(async (sql) =>
      sql.query(
        `insert into auth.users (email, encrypted_password, email_confirmed_at, raw_user_meta_data, raw_app_meta_data)
         values ($1, $2, now(), $3::jsonb, $4::jsonb)`,
        [
          invitation.email,
          await hashPassword(input.password),
          JSON.stringify({ full_name: input.fullName }),
          JSON.stringify({ invitation_id: invitation.id }),
        ],
      ),
    );
    return signInWithPassword(invitation.email, input.password);
  }
  const admin = supabaseAdmin();
  const { error } = await admin.auth.admin.createUser({
    email: invitation.email,
    password: input.password,
    email_confirm: true,
    user_metadata: { full_name: input.fullName },
    app_metadata: { invitation_id: invitation.id },
  });
  if (error) return { ok: false, message: "Účet se nepodařilo vytvořit. Zkuste to prosím znovu." };
  return signInWithPassword(invitation.email, input.password);
}
