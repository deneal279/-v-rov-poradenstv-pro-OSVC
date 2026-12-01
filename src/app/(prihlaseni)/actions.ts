"use server";

import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { z } from "zod";
import { homeForRole, safeNext } from "@/lib/session-token";
import { isDemo } from "@/server/config";
import { requestMeta } from "@/server/auth/request";
import {
  acceptInvitation,
  enrollTotp,
  savePendingRegistration,
  sendMagicLink,
  signInWithPassword,
  signOut,
  findUserByEmail,
  signUpWithPassword,
  verifyTotpCode,
} from "@/server/auth/service";
import { getSession, mfaPath, requireSession, setDemoSession } from "@/server/auth/session";
import { allow, isBot, TOO_MANY } from "@/server/security/limits";
import { rememberRegisteredEmail } from "@/server/demo/mailbox";
import { recordFunnel } from "@/server/telemetry/funnel";
import { DEMO_ACCOUNTS } from "@/server/demo/accounts";
import { currentConsentVersions } from "@/server/services/consents";
import { nextFirmStep } from "@/server/services/firm";

export type FormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
};

const email = z
  .string()
  .trim()
  .toLowerCase()
  .email("Zadejte platný e-mail, např. jmeno@firma.cz.")
  .max(254);
const password = z.string().min(10, "Heslo musí mít aspoň 10 znaků.").max(128);

function fieldErrors(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[String(issue.path[0])] ??= issue.message;
  return out;
}

async function redirectAfterLogin(next: string | null) {
  const session = await getSession();
  if (!session) redirect("/prihlaseni");
  if (session.role !== "firma")
    redirect(
      `${mfaPath(session)}?next=${encodeURIComponent(safeNext(next, homeForRole(session.role)))}`,
    );
  const target =
    next && next.startsWith("/firma") ? safeNext(next, "/firma") : await nextFirmStep(session);
  redirect(target);
}

/* ------------------------------ Registrace ------------------------------ */

const registrationSchema = z.object({
  email,
  fullName: z.string().trim().min(2, "Napište prosím jméno a příjmení.").max(200),
  phone: z
    .string()
    .trim()
    .max(40)
    .refine(
      (v) => v === "" || /^[+\d][\d\s]{7,}$/.test(v),
      "Telefon zadejte jako +420 777 123 456, nebo pole nechte prázdné.",
    ),
  consentProcessing: z.literal("on", {
    error: "Bez tohoto souhlasu vám nemůžeme spočítat výsledek ani uložit podklady.",
  }),
  consentMarketing: z.string().optional(),
  usePassword: z.string().optional(),
  password: z.string().optional(),
});

export async function registerAction(_: FormState, formData: FormData): Promise<FormState> {
  const raw = Object.fromEntries(formData) as Record<string, string>;
  const values = { email: raw.email ?? "", fullName: raw.fullName ?? "", phone: raw.phone ?? "" };
  const parsed = registrationSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };
  const data = parsed.data;
  const meta0 = await requestMeta();
  // Robot vyplnil skryté pole – tváříme se, že je hotovo, nic nevytvoříme.
  if (isBot(formData)) redirect(`/registrace/odeslano?email=${encodeURIComponent(data.email)}`);
  if (!(await allow("register_ip", meta0.ip)) || !(await allow("magic_email", data.email)))
    return { error: TOO_MANY, values };
  await recordFunnel("signup");
  // Demo pošta: jen pro NOVĚ registrovanou adresu (SEC-24).
  if (isDemo && !(await findUserByEmail(data.email))) await rememberRegisteredEmail(data.email);
  if (data.usePassword) {
    const pw = password.safeParse(data.password ?? "");
    if (!pw.success) return { fieldErrors: { password: pw.error.issues[0].message }, values };
  }

  const versions = await currentConsentVersions();
  const meta = await requestMeta();
  const consents = [{ versionId: versions.zpracovani_udaju.id, granted: true }];
  // Marketing jen při výslovném zaškrtnutí – nikdy předem.
  if (data.consentMarketing === "on")
    consents.push({ versionId: versions.marketing.id, granted: true });
  await savePendingRegistration({
    email: data.email,
    fullName: data.fullName,
    phone: data.phone || null,
    consents,
    ip: meta.ip,
    userAgent: meta.userAgent,
  });

  if (data.usePassword && data.password) {
    const result = await signUpWithPassword({
      email: data.email,
      password: data.password,
      fullName: data.fullName,
      phone: data.phone || null,
    });
    if (result.ok === "confirm_email")
      redirect(`/registrace/odeslano?email=${encodeURIComponent(data.email)}`);
    if (!result.ok) return { error: result.message, values };
    redirect("/firma/pruvodce/ico");
  }

  await sendMagicLink(data.email, "/firma/pruvodce/ico");
  redirect(`/registrace/odeslano?email=${encodeURIComponent(data.email)}`);
}

/* ------------------------------ Přihlášení ------------------------------ */

export async function loginWithLinkAction(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = email.safeParse(formData.get("email"));
  const next = safeNext(String(formData.get("next") ?? ""), "/firma");
  if (!parsed.success)
    return {
      fieldErrors: { email: parsed.error.issues[0].message },
      values: { email: String(formData.get("email") ?? "") },
    };
  const meta = await requestMeta();
  // Při překročení limitu se e-mail nepošle, ale odpověď je stejná (nejde zjistit, zda účet existuje).
  if (
    (await allow("magic_email", parsed.data)) &&
    (await allow("magic_ip", meta.ip)) &&
    !isBot(formData)
  )
    await sendMagicLink(parsed.data, next);
  redirect(`/registrace/odeslano?email=${encodeURIComponent(parsed.data)}&prihlaseni=1`);
}

export async function loginWithPasswordAction(
  _: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = { email: String(formData.get("email") ?? "") };
  const parsed = z
    .object({ email, password: z.string().min(1, "Zadejte heslo.") })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };
  const meta = await requestMeta();
  if (!(await allow("login_email", parsed.data.email)) || !(await allow("login_ip", meta.ip)))
    return { error: TOO_MANY, values };
  const result = await signInWithPassword(parsed.data.email, parsed.data.password);
  if (!result.ok) return { error: result.message, values };
  await redirectAfterLogin(String(formData.get("next") ?? "") || null);
  return {};
}

export async function signOutAction() {
  await signOut();
  redirect("/prihlaseni?odhlaseno=1");
}

/* ------------------------- Dvoufázové ověření --------------------------- */

const code = z
  .string()
  .trim()
  .regex(/^\d{3}\s?\d{3}$/, "Kód má 6 číslic.");

export async function verifyTotpAction(_: FormState, formData: FormData): Promise<FormState> {
  const session = await requireSession({ roles: ["poradce", "admin"], allowWithoutMfa: true });
  const parsed = code.safeParse(formData.get("code"));
  if (!parsed.success) return { fieldErrors: { code: parsed.error.issues[0].message } };
  // 6místný kód = milion možností → bez limitu by šel uhodnout.
  if (!(await allow("totp_user", session.userId))) return { fieldErrors: { code: TOO_MANY } };
  const ok = await verifyTotpCode(
    session,
    parsed.data.replace(/\s/g, ""),
    String(formData.get("factorId") ?? "") || undefined,
  );
  if (!ok)
    return {
      fieldErrors: {
        code: "Kód nesedí. Zadejte aktuální kód z aplikace (mění se každých 30 sekund).",
      },
    };
  redirect(safeNext(String(formData.get("next") ?? ""), homeForRole(session.role)));
}

export type EnrollState = { secret?: string; qrSvg?: string; factorId?: string; error?: string };

export async function startTotpEnrollmentAction(): Promise<EnrollState> {
  const session = await requireSession({ roles: ["poradce", "admin"], allowWithoutMfa: true });
  try {
    const enrollment = await enrollTotp(session);
    const qrSvg = await QRCode.toString(enrollment.uri, {
      type: "svg",
      margin: 1,
      width: 192,
      color: { dark: "#161c20", light: "#ffffff" },
    });
    return { secret: enrollment.secret, qrSvg, factorId: enrollment.factorId };
  } catch {
    // Detail chyby jen do logu serveru, ne uživateli.
    return { error: "Ověřovací aplikaci se teď nepodařilo připojit. Zkuste to prosím znovu." };
  }
}

/* ------------------------------- Pozvánka -------------------------------- */

export async function acceptInviteAction(_: FormState, formData: FormData): Promise<FormState> {
  const values = { fullName: String(formData.get("fullName") ?? "") };
  const parsed = z
    .object({
      token: z.string().min(20),
      fullName: z.string().trim().min(2, "Napište jméno a příjmení.").max(200),
      password,
      passwordAgain: z.string(),
    })
    .refine((d) => d.password === d.passwordAgain, {
      path: ["passwordAgain"],
      message: "Hesla se neshodují.",
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };
  if (!(await allow("invite_ip", (await requestMeta()).ip))) return { error: TOO_MANY, values };
  const result = await acceptInvitation(parsed.data.token, {
    fullName: parsed.data.fullName,
    password: parsed.data.password,
  });
  if (!result.ok) return { error: result.message, values };
  redirect("/prihlaseni/nastaveni-overeni");
}

/* --------------------------------- Demo ---------------------------------- */

/** JEN DEMO: rychlé přihlášení za smyšlený účet (poradce/admin pak stejně musí zadat TOTP kód). */
export async function demoSignInAsAction(formData: FormData) {
  if (!isDemo) throw new Error("Není k dispozici");
  const account = DEMO_ACCOUNTS.find((a) => a.id === formData.get("accountId"));
  if (!account) throw new Error("Neznámý demo účet");
  await setDemoSession({
    userId: account.id,
    email: account.email,
    role: account.role,
    aal: "aal1",
  });
  await redirectAfterLogin(null);
}
