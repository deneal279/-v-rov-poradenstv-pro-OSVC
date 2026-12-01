import "server-only";
import { strToU8, zipSync } from "fflate";
import { site } from "@/config/site";
import { getDb } from "../db";
import { dbClaims, type Session } from "../auth/session";

/** Export všech dat uživatele (GDPR, právo na přístup a přenositelnost). Vše čteno přes RLS. */
export async function buildDataExport(session: Session) {
  const db = await getDb();
  const data = await db.asUser(dbClaims(session), async (sql) => {
    const q = <T = Record<string, unknown>>(text: string, params: unknown[] = []) =>
      sql.query<T>(text, params);
    const profile = await q(
      "select id, email, full_name, phone, app_role, created_at from public.profiles where id = $1",
      [session.userId],
    );
    const memberships = await q(
      "select organization_id, role, created_at from public.memberships where profile_id = $1",
      [session.userId],
    );
    const orgIds = memberships.map((m) => m.organization_id as string);
    const organizations = orgIds.length
      ? await q(
          "select id, type, name, created_at from public.organizations where id = any($1::uuid[])",
          [orgIds],
        )
      : [];
    const companies = orgIds.length
      ? await q("select * from public.companies where organization_id = any($1::uuid[])", [orgIds])
      : [];
    const cases = orgIds.length
      ? await q("select * from public.cases where organization_id = any($1::uuid[])", [orgIds])
      : [];
    const caseIds = cases.map((c) => c.id as string);
    const caseHistory = caseIds.length
      ? await q(
          "select * from public.case_status_history where case_id = any($1::uuid[]) order by created_at",
          [caseIds],
        )
      : [];
    const consents = await q(
      `select c.consent_type, c.granted, v.version, v.title, v.body_md as text, c.created_at, host(c.ip) as ip, c.user_agent, c.source
         from public.consents c join public.consent_versions v on v.id = c.consent_version_id
        where c.profile_id = $1 order by c.created_at`,
      [session.userId],
    );
    const dataRequests = await q(
      "select request_type, status, note, created_at, resolved_at from public.data_requests where profile_id = $1 order by created_at",
      [session.userId],
    );
    const auditLog = await q(
      `select created_at, action, actor_role, entity_type, entity_id, case_id, (actor_id = $1) as own from public.audit_log
        where actor_id = $1 or organization_id = any($2::uuid[]) order by created_at`,
      [session.userId, orgIds],
    );
    return {
      profile: profile[0] ?? null,
      memberships,
      organizations,
      companies,
      cases,
      caseHistory,
      consents,
      dataRequests,
      auditLog,
    };
  });

  // IP adresy jen u vlastních akcí uživatele (SEC-26) – sloupec čte jen server.
  const ownIps = await db.asSystem((sql) =>
    sql.query<{ created_at: string; action: string; ip: string | null }>(
      "select created_at, action, host(ip) as ip from public.audit_log where actor_id = $1 and ip is not null order by created_at",
      [session.userId],
    ),
  );
  const exportedAt = new Date().toISOString();
  const json = JSON.stringify(
    {
      export: {
        service: site.name,
        exportedAt,
        format: "1.0",
        note: "Export všech údajů, které o vás vedeme. Dokumenty jsou ve složce soubory/.",
      },
      ...data,
      myAuditIps: ownIps,
      documents: [],
    },
    null,
    2,
  );
  const zip = zipSync({
    "data.json": strToU8(json),
    "soubory/README.txt": strToU8(
      "Nahrané dokumenty se sem přidají, jakmile bude hotové nahrávání dokumentů (fáze 6 roadmapy).\nZatím jste žádné dokumenty nenahráli.",
    ),
  });

  await db.asSystem(async (sql) => {
    await sql.query(
      "insert into public.data_requests (profile_id, request_type, status, resolved_at, resolution_note) values ($1, 'export', 'vyrizeno', now(), 'Staženo v aplikaci')",
      [session.userId],
    );
    await sql.query(
      "insert into public.audit_log (actor_id, actor_role, action, entity_type, entity_id) values ($1, $2, 'export.download', 'profiles', $1)",
      [session.userId, session.role],
    );
  });
  return { zip, filename: `moje-data-${exportedAt.slice(0, 10)}.zip` };
}

export async function requestErasure(session: Session, note: string | null) {
  const db = await getDb();
  await db.asUser(dbClaims(session), async (sql) => {
    const [open] = await sql.query(
      "select 1 from public.data_requests where profile_id = $1 and request_type = 'vymaz' and status in ('prijato','zpracovava_se')",
      [session.userId],
    );
    if (open) return;
    await sql.query(
      "insert into public.data_requests (profile_id, request_type, note) values ($1, 'vymaz', $2)",
      [session.userId, note],
    );
  });
}

export async function myDataOverview(session: Session) {
  const db = await getDb();
  return db.asUser(dbClaims(session), async (sql) => {
    const [profile] = await sql.query<{
      email: string;
      full_name: string | null;
      phone: string | null;
      created_at: string;
    }>("select email, full_name, phone, created_at from public.profiles where id = $1", [
      session.userId,
    ]);
    const requests = await sql.query<{
      id: string;
      request_type: string;
      status: string;
      created_at: string;
      resolved_at: string | null;
    }>(
      "select id, request_type, status, created_at, resolved_at from public.data_requests where profile_id = $1 order by created_at desc limit 10",
      [session.userId],
    );
    const access = await sql.query<{
      created_at: string;
      action: string;
      actor_role: string | null;
      actor_name: string | null;
    }>(
      `select a.created_at, a.action, a.actor_role, p.full_name as actor_name from public.audit_log a
         left join public.profiles p on p.id = a.actor_id
        where a.organization_id in (select organization_id from public.memberships where profile_id = $1)
          and a.actor_id is not null and a.actor_id <> $1
        order by a.created_at desc limit 10`,
      [session.userId],
    );
    return { profile, requests, access };
  });
}
