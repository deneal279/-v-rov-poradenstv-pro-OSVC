import "server-only";
import { dbClaims, type Session } from "../auth/session";
import { getDb } from "../db";

export type CaseOverview = {
  caseId: string;
  status: string;
  companyName: string;
  history: Array<{
    to_status: string;
    from_status: string | null;
    reason: string | null;
    created_at: string;
  }>;
  advisor: { full_name: string | null; email: string; phone: string | null } | null;
};

/** Stav případu pro firmu – vše přes RLS (historie, profil přiřazeného poradce). */
export async function caseOverview(session: Session): Promise<CaseOverview | null> {
  const db = await getDb();
  return db.asUser(dbClaims(session), async (sql) => {
    const [kase] = await sql.query<{
      id: string;
      status: string;
      assigned_advisor_id: string | null;
      name: string;
    }>(
      `select c.id, c.status, c.assigned_advisor_id, co.name from public.cases c join public.companies co on co.id = c.company_id
        join public.memberships m on m.organization_id = c.organization_id and m.profile_id = $1
        order by c.created_at desc limit 1`,
      [session.userId],
    );
    if (!kase) return null;
    const history = await sql.query<CaseOverview["history"][number]>(
      "select to_status, from_status, reason, created_at from public.case_status_history where case_id = $1 order by created_at",
      [kase.id],
    );
    const [advisor] = kase.assigned_advisor_id
      ? await sql.query<NonNullable<CaseOverview["advisor"]>>(
          "select full_name, email, phone from public.profiles where id = $1",
          [kase.assigned_advisor_id],
        )
      : [];
    return {
      caseId: kase.id,
      status: kase.status,
      companyName: kase.name,
      history,
      advisor: advisor ?? null,
    };
  });
}
