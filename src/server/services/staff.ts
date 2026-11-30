import "server-only";
import { getDb } from "../db";
import { dbClaims, type Session } from "../auth/session";

export type CaseListItem = {
  id: string;
  company_name: string;
  ico: string;
  status: string;
  requested_amount: string | null;
  purpose_category: string | null;
  advisor_name: string | null;
  assigned_advisor_id: string | null;
  updated_at: string;
};

const caseListSql = `
  select c.id, co.name as company_name, co.ico, c.status, c.requested_amount, c.purpose_category,
         p.full_name as advisor_name, c.assigned_advisor_id, c.updated_at
    from public.cases c
    join public.companies co on co.id = c.company_id
    left join public.profiles p on p.id = c.assigned_advisor_id
   order by c.updated_at desc`;

/** Poradce: jen přiřazené případy – filtr dělá RLS, ne tento dotaz. */
export async function advisorCases(session: Session) {
  const db = await getDb();
  return db.asUser(dbClaims(session), (sql) => sql.query<CaseListItem>(caseListSql));
}

/** Admin: všechny případy (RLS pustí jen admina s aal2). */
export async function adminCases(session: Session) {
  return advisorCases(session);
}

export async function adminAdvisors(session: Session) {
  const db = await getDb();
  return db.asUser(dbClaims(session), (sql) =>
    sql.query<{ id: string; full_name: string | null; email: string }>(
      "select id, full_name, email from public.profiles where app_role = 'poradce' and deleted_at is null order by full_name",
    ),
  );
}

export async function adminAdvisoryOrgs(session: Session) {
  const db = await getDb();
  return db.asUser(dbClaims(session), (sql) =>
    sql.query<{ id: string; name: string }>(
      "select id, name from public.organizations where type = 'advisory' order by name",
    ),
  );
}

export async function adminInvitations(session: Session) {
  const db = await getDb();
  return db.asUser(dbClaims(session), (sql) =>
    sql.query<{
      id: string;
      email: string;
      role: string;
      created_at: string;
      expires_at: string;
      accepted_at: string | null;
      revoked_at: string | null;
    }>(
      "select id, email, role, created_at, expires_at, accepted_at, revoked_at from public.invitations order by created_at desc",
    ),
  );
}

export async function assignAdvisor(session: Session, caseId: string, advisorId: string) {
  const db = await getDb();
  await db.asUser(dbClaims(session), (sql) =>
    sql.query("select public.assign_case_advisor($1, $2)", [caseId, advisorId]),
  );
}

export async function revokeInvitation(session: Session, invitationId: string) {
  const db = await getDb();
  await db.asUser(dbClaims(session), (sql) =>
    sql.query(
      "update public.invitations set revoked_at = now() where id = $1 and accepted_at is null",
      [invitationId],
    ),
  );
}
