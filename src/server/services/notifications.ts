import "server-only";
import { caseStatusMeta, type CaseStatus } from "@/components/ui/case-status-badge";
import { appUrl } from "../config";
import { dbClaims, type Session } from "../auth/session";
import { getDb } from "../db";
import { sendEmail } from "../email";

type Pending = {
  id: string;
  email: string;
  full_name: string | null;
  app_role: string;
  payload: { to: CaseStatus; reason?: string | null; advisor?: boolean };
};

/** Text notifikace podle nového stavu (bez důvěrných detailů – ty jsou až v aplikaci). */
export function notificationText(payload: Pending["payload"]) {
  const meta = caseStatusMeta[payload.to];
  if (payload.advisor)
    return {
      subject: "Máte nový předaný případ",
      body: "Firma vám předala případ s balíčkem podkladů. Otevřete ho v aplikaci.",
      path: "/poradce",
    };
  const body =
    {
      predano: "Váš případ jsme předali poradci. Ozve se vám, obvykle do 2 pracovních dnů.",
      v_kontrole: "Poradce právě prochází vaše podklady.",
      doplneni: "Poradce potřebuje doplnit podklady. Podívejte se do aplikace, co přesně chybí.",
      podano: "Poradce podal žádost v bance. Teď čekáme na její posouzení.",
      schvaleno: "Banka žádost schválila. Poradce s vámi probere další kroky.",
      zamitnuto: "Banka žádost tentokrát nepovolila. Poradce s vámi probere, co dál.",
      nacerpano: "Úvěr je načerpaný. Děkujeme.",
      uzavreno: "Případ jsme uzavřeli.",
    }[payload.to as string] ??
    meta?.description ??
    "Změnil se stav vašeho případu.";
  return {
    subject: `Stav vašeho úvěru: ${meta?.label ?? payload.to}`,
    body,
    path: "/firma/pripad",
  };
}

/** Odešle čekající e-maily (volá se po změně stavu a z cronu). */
export async function processNotificationEmails(limit = 20) {
  const db = await getDb();
  const pending = await db.asSystem((sql) =>
    sql.query<Pending>(
      `select n.id, p.email, p.full_name, p.app_role, n.payload from public.notifications n
         join public.profiles p on p.id = n.profile_id
        where n.email_status = 'ceka' and n.kind = 'case_status' and p.deleted_at is null
        order by n.created_at limit $1`,
      [limit],
    ),
  );
  for (const n of pending) {
    const text = notificationText(n.payload);
    let status: "odeslano" | "chyba" = "odeslano";
    try {
      await sendEmail({
        to: n.email,
        subject: text.subject,
        body: `Dobrý den${n.full_name ? `, ${n.full_name}` : ""},\n\n${text.body}`,
        link: `${appUrl}${text.path}`,
      });
    } catch {
      status = "chyba";
    }
    await db.asSystem((sql) =>
      sql.query(
        "update public.notifications set email_status = $2, email_sent_at = case when $2 = 'odeslano' then now() end where id = $1",
        [n.id, status],
      ),
    );
  }
  return pending.length;
}

export async function myNotifications(session: Session, caseId: string) {
  const db = await getDb();
  return db.asUser(dbClaims(session), (sql) =>
    sql.query<{
      id: string;
      payload: Pending["payload"];
      created_at: string;
      read_at: string | null;
    }>(
      "select id, payload, created_at, read_at from public.notifications where case_id = $1 order by created_at desc limit 20",
      [caseId],
    ),
  );
}

export async function markNotificationsRead(session: Session, caseId: string) {
  const db = await getDb();
  await db.asUser(dbClaims(session), (sql) =>
    sql.query(
      "update public.notifications set read_at = now() where case_id = $1 and read_at is null",
      [caseId],
    ),
  );
}
