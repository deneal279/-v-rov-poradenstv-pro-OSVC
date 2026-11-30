import "server-only";
import { matchProviders, type Provider } from "@/lib/advisor/providers";
import type { BoardCase } from "@/lib/advisor/board";
import type { AnalysisInput, AnalysisResult } from "@/lib/analysis";
import { docTypeLabels, type DocType } from "@/lib/documents/types";
import { dbClaims, type Session } from "../auth/session";
import { getDb } from "../db";
import { audit } from "./documents";

export class AdvisorError extends Error {}

/** Přehled případů poradce – co vidí, určuje RLS (přiřazené případy, vedoucí týmu). */
export async function advisorBoard(session: Session): Promise<BoardCase[]> {
  const db = await getDb();
  const rows = await db.asUser(dbClaims(session), (sql) =>
    sql.query<BoardCase & { requested_amount: string | null }>(
      `select c.id, co.name as company_name, co.ico, c.status, c.purpose_category, c.requested_amount,
              (select a.score from public.analyses a where a.case_id = c.id order by a.created_at desc limit 1) as score,
              coalesce((select max(h.created_at) from public.case_status_history h where h.case_id = c.id and h.to_status = c.status), c.handed_over_at, c.updated_at) as status_since,
              (c.status = 'k_posouzeni') as consumer_flag,
              (select count(*)::int from public.case_tasks t where t.case_id = c.id and t.done_at is null) as open_tasks,
              (select count(*)::int from public.case_tasks t where t.case_id = c.id and t.done_at is null and t.due_on < current_date) as overdue_tasks,
              p.full_name as advisor_name
         from public.cases c
         join public.companies co on co.id = c.company_id
         left join public.profiles p on p.id = c.assigned_advisor_id
        where c.status not in ('koncept', 'sber_podkladu', 'vysledek')
        order by c.updated_at desc`,
    ),
  );
  return rows.map((r) => ({
    ...r,
    requested_amount: r.requested_amount === null ? null : Number(r.requested_amount),
  }));
}

export type AdvisorCaseDetail = Awaited<ReturnType<typeof advisorCaseDetail>>;

/** Detail případu na jedné obrazovce. Každé zobrazení se zapíše do auditu. */
export async function advisorCaseDetail(session: Session, caseId: string) {
  const db = await getDb();
  const data = await db.asUser(dbClaims(session), async (sql) => {
    const [kase] = await sql.query<{
      id: string;
      status: string;
      organization_id: string;
      purpose_category: string | null;
      purpose_description: string | null;
      requested_amount: string | null;
      consumer_purpose_flag: boolean;
      consumer_purpose_reason: string | null;
      assigned_advisor_id: string | null;
      created_at: string;
      handed_over_at: string | null;
    }>(
      `select id, status, organization_id, purpose_category, purpose_description, requested_amount, consumer_purpose_flag, consumer_purpose_reason,
              assigned_advisor_id, created_at, handed_over_at from public.cases where id = $1`,
      [caseId],
    );
    if (!kase) return null;
    const [company] = await sql.query<{
      name: string;
      ico: string;
      dic: string | null;
      legal_form: string | null;
      is_natural_person: boolean;
      tax_regime: string | null;
      address: { text?: string } | null;
      founded_on: string | null;
      registry_flags: { insolvence?: boolean | null; nespolehlivy_platce_dph?: boolean | null };
      profile_overrides: Record<string, string>;
      source: string;
      nace: string[];
    }>(
      `select name, ico, dic, legal_form, is_natural_person, tax_regime, address, founded_on::text, registry_flags, profile_overrides, source,
              coalesce(array(select jsonb_array_elements_text(registry_data #> '{profile,ares,data,nace}')), '{}') as nace
         from public.companies where id = (select company_id from public.cases where id = $1)`,
      [caseId],
    );
    const contacts = await sql.query<{
      full_name: string | null;
      email: string;
      phone: string | null;
    }>(
      `select p.full_name, p.email, p.phone from public.memberships m join public.profiles p on p.id = m.profile_id
        where m.organization_id = $1 and p.deleted_at is null order by m.created_at`,
      [kase.organization_id],
    );
    const values = await sql.query<{
      id: string;
      document_id: string;
      doc_type: DocType;
      original_filename: string;
      label: string;
      unit: string;
      period_label: string | null;
      value_numeric: string | null;
      value_text: string | null;
      ai_value_numeric: string | null;
      status: string;
      source_page: number | null;
      source_quote: string | null;
      confidence: string | null;
    }>(
      `select v.id, v.document_id, d.doc_type, d.original_filename, v.label, v.unit, coalesce(v.period_label, d.period_label) as period_label,
              v.value_numeric, v.value_text, v.ai_value_numeric, v.status, v.source_page, v.source_quote, v.confidence
         from public.extracted_values v join public.documents d on d.id = v.document_id
        where v.case_id = $1 and v.status <> 'nenalezeno' order by d.doc_type, v.period_label desc nulls last, v.field_key`,
      [caseId],
    );
    const documents = await sql.query<{
      id: string;
      doc_type: DocType;
      original_filename: string;
      mime_type: string;
      status: string;
      period_label: string | null;
      suspicious_content: boolean;
      created_at: string;
      page_count: number | null;
    }>(
      "select id, doc_type, original_filename, mime_type, status, period_label, suspicious_content, created_at, page_count from public.documents where case_id = $1 order by created_at",
      [caseId],
    );
    const [analysis] = await sql.query<{
      result: AnalysisResult;
      input: AnalysisInput;
      created_at: string;
      explanation: string | null;
      version: number | null;
    }>(
      `select a.result, a.input, a.created_at, a.explanation, r.version from public.analyses a left join public.bank_rules r on r.id = a.rules_id
        where a.case_id = $1 order by a.created_at desc limit 1`,
      [caseId],
    );
    const packages = await sql.query<{
      id: string;
      version: number;
      page_count: number;
      created_at: string;
    }>(
      "select id, version, page_count, created_at from public.generated_packages where case_id = $1 order by version desc",
      [caseId],
    );
    const notes = await sql.query<{
      id: string;
      body: string;
      created_at: string;
      author: string | null;
    }>(
      `select n.id, n.body, n.created_at, p.full_name as author from public.advisor_notes n left join public.profiles p on p.id = n.author_id
        where n.case_id = $1 order by n.created_at desc`,
      [caseId],
    );
    const tasks = await sql.query<{
      id: string;
      title: string;
      due_on: string | null;
      done_at: string | null;
      created_at: string;
    }>(
      "select id, title, due_on::text, done_at, created_at from public.case_tasks where case_id = $1 order by done_at nulls first, due_on nulls last, created_at",
      [caseId],
    );
    const history = await sql.query<{
      from_status: string | null;
      to_status: string;
      reason: string | null;
      created_at: string;
      who: string | null;
      role: string | null;
    }>(
      `select h.from_status, h.to_status, h.reason, h.created_at, p.full_name as who, p.app_role as role
         from public.case_status_history h left join public.profiles p on p.id = h.changed_by
        where h.case_id = $1 order by h.created_at desc`,
      [caseId],
    );
    const [deal] = await sql.query<{
      provider_id: string | null;
      product: string | null;
      amount: string | null;
      term_months: number | null;
      drawn_on: string | null;
      commission_amount: string | null;
      commission_note: string | null;
      updated_at: string;
    }>(
      "select provider_id, product, amount, term_months, drawn_on::text, commission_amount, commission_note, updated_at from public.deals where case_id = $1",
      [caseId],
    );
    const decisions = await sql.query<{
      decision: string;
      reason: string;
      decided_at: string;
      who: string | null;
    }>(
      `select d.decision, d.reason, d.decided_at, p.full_name as who from public.consumer_purpose_decisions d left join public.profiles p on p.id = d.decided_by
        where d.case_id = $1 order by d.decided_at desc`,
      [caseId],
    );
    const providers = await sql.query<
      Provider & { min_amount: string | null; max_amount: string | null }
    >("select * from public.bank_providers order by name");
    const auditRows = await sql.query<{
      created_at: string;
      action: string;
      actor_role: string | null;
      who: string | null;
    }>(
      `select a.created_at, a.action, a.actor_role, p.full_name as who from public.audit_log a left join public.profiles p on p.id = a.actor_id
        where a.case_id = $1 order by a.created_at desc limit 30`,
      [caseId],
    );
    return {
      kase,
      company,
      contacts,
      values,
      documents,
      analysis: analysis ?? null,
      packages,
      notes,
      tasks,
      history,
      deal: deal ?? null,
      decisions,
      providers,
      auditRows,
    };
  });
  if (!data) return null;
  await db.asSystem((sql) =>
    audit(sql, session, {
      action: "case.view",
      entityType: "cases",
      entityId: caseId,
      caseId,
      organizationId: data.kase.organization_id,
    }),
  );

  const providers: Provider[] = data.providers.map((p) => ({
    ...p,
    min_amount: p.min_amount === null ? null : Number(p.min_amount),
    max_amount: p.max_amount === null ? null : Number(p.max_amount),
  }));
  const r = data.analysis?.result;
  const matches = matchProviders(
    providers,
    {
      amount: data.kase.requested_amount ? Number(data.kase.requested_amount) : null,
      purpose: data.kase.purpose_category,
      termMonths: r?.capacity.defaultTermMonths ?? null,
      historyMonths: r?.metrics.historyMonths.value ?? null,
      score: r?.score ?? null,
      isNaturalPerson: data.company.is_natural_person,
      recommendedProducts: r?.products.map((p) => p.code) ?? [],
      uploadedDocTypes: [...new Set(data.documents.map((d) => d.doc_type))],
    },
    (t) => docTypeLabels[t as DocType] ?? t,
  );
  return { ...data, providers, matches };
}

export async function transitionCase(
  session: Session,
  caseId: string,
  to: string,
  reason: string | null,
) {
  const db = await getDb();
  try {
    await db.asUser(dbClaims(session), (sql) =>
      sql.query("select public.transition_case_status($1, $2, $3)", [caseId, to, reason]),
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : "";
    throw new AdvisorError(
      msg.includes("povinný důvod")
        ? "K tomuto kroku napište důvod."
        : msg.includes("není pro roli")
          ? "Tento přechod teď není povolený."
          : "Stav se nepodařilo změnit.",
    );
  }
}

export async function addNote(session: Session, caseId: string, body: string) {
  const db = await getDb();
  const ok = await db
    .asUser(dbClaims(session), (sql) =>
      sql.query(
        "insert into public.advisor_notes (case_id, author_id, body) values ($1, $2, $3) returning id",
        [caseId, session.userId, body],
      ),
    )
    .catch(() => []);
  if (!ok.length) throw new AdvisorError("Poznámku se nepodařilo uložit.");
}

export async function addTask(
  session: Session,
  caseId: string,
  title: string,
  dueOn: string | null,
) {
  const db = await getDb();
  const ok = await db
    .asUser(dbClaims(session), (sql) =>
      sql.query(
        "insert into public.case_tasks (case_id, title, due_on, assignee_id, created_by) values ($1, $2, $3, $4, $4) returning id",
        [caseId, title, dueOn, session.userId],
      ),
    )
    .catch(() => []);
  if (!ok.length) throw new AdvisorError("Úkol se nepodařilo uložit.");
}

export async function setTaskDone(session: Session, taskId: string, done: boolean) {
  const db = await getDb();
  const rows = await db.asUser(dbClaims(session), (sql) =>
    sql.query(
      "update public.case_tasks set done_at = case when $2 then now() end, done_by = case when $2 then $3::uuid end where id = $1 returning case_id",
      [taskId, done, session.userId],
    ),
  );
  if (!rows.length) throw new AdvisorError("Úkol nejde změnit.");
}

export type DealInput = {
  providerId: string | null;
  product: string | null;
  amount: number | null;
  termMonths: number | null;
  drawnOn: string | null;
  commissionAmount: number | null;
  commissionNote: string | null;
};

export async function saveDeal(session: Session, caseId: string, d: DealInput) {
  const db = await getDb();
  const rows = await db
    .asUser(dbClaims(session), (sql) =>
      sql.query(
        `insert into public.deals (case_id, provider_id, product, amount, term_months, drawn_on, commission_amount, commission_note, updated_by)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         on conflict (case_id) do update set provider_id = excluded.provider_id, product = excluded.product, amount = excluded.amount,
           term_months = excluded.term_months, drawn_on = excluded.drawn_on, commission_amount = excluded.commission_amount,
           commission_note = excluded.commission_note, updated_by = excluded.updated_by
         returning case_id`,
        [
          caseId,
          d.providerId,
          d.product,
          d.amount,
          d.termMonths,
          d.drawnOn,
          d.commissionAmount,
          d.commissionNote,
          session.userId,
        ],
      ),
    )
    .catch(() => []);
  if (!rows.length) throw new AdvisorError("Obchod se nepodařilo uložit.");
}

/**
 * Povinné rozhodnutí poradce u „Možný spotřebitelský účel“:
 * podnikatelský → firma pokračuje sběrem podkladů; spotřebitelský → případ se uzavře (mimo rozsah služby).
 */
export async function decideConsumerPurpose(
  session: Session,
  caseId: string,
  decision: "podnikatelsky" | "spotrebitelsky",
  reason: string,
) {
  const db = await getDb();
  await db.asUser(dbClaims(session), async (sql) => {
    const [kase] = await sql.query<{ status: string }>(
      "select status from public.cases where id = $1",
      [caseId],
    );
    if (kase?.status !== "k_posouzeni") throw new AdvisorError("Případ nečeká na posouzení účelu.");
    await sql.query(
      "insert into public.consumer_purpose_decisions (case_id, decision, reason, decided_by) values ($1, $2, $3, $4)",
      [caseId, decision, reason, session.userId],
    );
    await sql.query("select public.transition_case_status($1, $2, $3)", [
      caseId,
      decision === "podnikatelsky" ? "sber_podkladu" : "uzavreno",
      reason,
    ]);
  });
  if (decision === "podnikatelsky")
    await db.asSystem((sql) =>
      sql.query("update public.cases set consumer_purpose_flag = false where id = $1", [caseId]),
    );
}

export async function advisorNotifications(session: Session) {
  const db = await getDb();
  return db.asUser(dbClaims(session), (sql) =>
    sql.query<{
      id: string;
      kind: string;
      payload: Record<string, string>;
      case_id: string | null;
      created_at: string;
      read_at: string | null;
      company: string | null;
    }>(
      `select n.id, n.kind, n.payload, n.case_id, n.created_at, n.read_at,
              (select co.name from public.cases c join public.companies co on co.id = c.company_id where c.id = n.case_id) as company
         from public.notifications n where n.profile_id = $1 order by n.created_at desc limit 30`,
      [session.userId],
    ),
  );
}

export async function markAdvisorNotificationsRead(session: Session) {
  const db = await getDb();
  await db.asUser(dbClaims(session), (sql) =>
    sql.query(
      "update public.notifications set read_at = now() where profile_id = $1 and read_at is null",
      [session.userId],
    ),
  );
}

/** Připomínky úkolů s termínem do zítřka (volá cron). */
export async function processTaskReminders() {
  const db = await getDb();
  return db.asSystem(async (sql) => {
    const due = await sql.query<{
      id: string;
      case_id: string;
      profile_id: string;
      title: string;
      due_on: string;
    }>(
      `update public.case_tasks set reminder_sent_at = now()
        where done_at is null and reminder_sent_at is null and due_on is not null and due_on <= current_date + 1 and coalesce(assignee_id, created_by) is not null
        returning id, case_id, coalesce(assignee_id, created_by) as profile_id, title, due_on::text`,
    );
    for (const t of due)
      await sql.query(
        "insert into public.notifications (profile_id, case_id, kind, payload) values ($1, $2, 'termin_ukolu', $3::jsonb)",
        [t.profile_id, t.case_id, JSON.stringify({ task: t.title, due_on: t.due_on })],
      );
    return due.length;
  });
}
