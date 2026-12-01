import "server-only";
import { getDb } from "../db";
import { recordFunnel } from "../telemetry/funnel";
import { dbClaims, type Session } from "../auth/session";
import type { CompanyProfile } from "../registries/profile";

export type FirmCompany = {
  id: string;
  ico: string;
  name: string;
  legal_form: string | null;
  is_natural_person: boolean;
  tax_regime: string | null;
  dic: string | null;
  address: { text?: string };
  registry_flags: { insolvence?: boolean | null; nespolehlivy_platce_dph?: boolean | null };
  registry_data: { collection?: { applicable: boolean; searchUrl?: string } | null };
  profile_overrides: Record<string, string>;
  source: string;
};

export type FirmCase = {
  id: string;
  status: string;
  purpose_category: string | null;
  purpose_description: string | null;
  requested_amount: string | null;
  calculator_input: unknown;
  consumer_purpose_flag: boolean;
  consumer_purpose_reason: string | null;
};

export type FirmState = {
  organization: { id: string; name: string } | null;
  company: FirmCompany | null;
  activeCase: FirmCase | null;
};

/** Stav firmy přihlášeného uživatele – vše přes RLS. */
export async function firmState(session: Session): Promise<FirmState> {
  const db = await getDb();
  return db.asUser(dbClaims(session), async (sql) => {
    const [organization] = await sql.query<{ id: string; name: string }>(
      `select o.id, o.name from public.organizations o
         join public.memberships m on m.organization_id = o.id
        where m.profile_id = $1 and o.type = 'client' and o.deleted_at is null
        order by m.created_at limit 1`,
      [session.userId],
    );
    if (!organization) return { organization: null, company: null, activeCase: null };
    const [company] = await sql.query<FirmCompany>(
      `select id, ico, name, legal_form, is_natural_person, tax_regime, dic, address, registry_flags,
              registry_data - 'profile' as registry_data, profile_overrides, source
         from public.companies where organization_id = $1 and deleted_at is null order by created_at limit 1`,
      [organization.id],
    );
    const [activeCase] = company
      ? await sql.query<FirmCase>(
          `select id, status, purpose_category, purpose_description, requested_amount, calculator_input,
                  consumer_purpose_flag, consumer_purpose_reason
             from public.cases where company_id = $1 and status <> 'uzavreno' order by created_at desc limit 1`,
          [company.id],
        )
      : [];
    return { organization, company: company ?? null, activeCase: activeCase ?? null };
  });
}

/** Kam má firma pokračovat (po přihlášení rovnou do dalšího kroku). */
export async function nextFirmStep(session: Session) {
  const state = await firmState(session);
  if (!state.company) return "/firma/pruvodce/ico";
  if (state.activeCase?.consumer_purpose_flag) return "/firma/pruvodce/posouzeni";
  if (!state.activeCase?.purpose_category) return "/firma/pruvodce/ucel";
  if (state.activeCase.status === "vysledek") return "/firma/pruvodce/vysledek";
  if (
    ["predano", "v_kontrole", "doplneni", "podano", "schvaleno", "zamitnuto", "nacerpano"].includes(
      state.activeCase.status,
    )
  )
    return "/firma/pripad";
  return "/firma/pruvodce/dokumenty";
}

export type ConfirmedCompany = {
  ico: string;
  name: string;
  legalForm: string;
  isNaturalPerson: boolean;
  address: string;
  foundedOn: string | null;
  dic: string | null;
  nace: string[];
  taxRegime: "ucetnictvi" | "danova_evidence" | "pausalni_vydaje" | "pausalni_dan" | "nevim" | null;
  source: "ares" | "manual" | "demo";
  profile: CompanyProfile | null;
  overrides: Record<string, string>;
  flags: { insolvence: boolean | null; nespolehlivy_platce_dph: boolean | null };
};

/** Krok IČO: založí firmu a případ (přes RLS jako uživatel). */
export async function createCompanyAndCase(
  session: Session,
  company: ConfirmedCompany,
  calculatorInput: unknown,
) {
  const db = await getDb();
  let newCaseId: string | null = null;
  const companyId = await db.asUser(dbClaims(session), async (sql) => {
    const [organization] = await sql.query<{ id: string }>(
      `select o.id from public.organizations o join public.memberships m on m.organization_id = o.id
        where m.profile_id = $1 and o.type = 'client' and m.role in ('owner','member') order by m.created_at limit 1`,
      [session.userId],
    );
    if (!organization) throw new Error("Účet nemá firmu");
    const [existing] = await sql.query<{ id: string }>(
      "select id from public.companies where organization_id = $1 and ico = $2",
      [organization.id, company.ico],
    );
    if (existing) return existing.id;
    const registryData = company.profile
      ? {
          profile: company.profile,
          collection: company.profile.collection,
          checkedAt: company.profile.ares.checkedAt,
        }
      : { collection: null };
    const [created] = await sql.query<{ id: string }>(
      `insert into public.companies (organization_id, ico, dic, name, legal_form, is_natural_person, tax_regime, address,
         nace_codes, founded_on, registry_data, registry_flags, registry_checked_at, authority_confirmed_at, source, profile_overrides)
       values ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11::jsonb, $12::jsonb, $13, now(), $14, $15::jsonb) returning id`,
      [
        organization.id,
        company.ico,
        company.dic,
        company.name,
        company.legalForm,
        company.isNaturalPerson,
        company.taxRegime,
        JSON.stringify({ text: company.address }),
        company.nace,
        company.foundedOn,
        JSON.stringify(registryData),
        JSON.stringify(company.flags),
        company.profile ? new Date().toISOString() : null,
        company.source,
        JSON.stringify(company.overrides),
      ],
    );
    await sql.query("update public.organizations set name = $2 where id = $1", [
      organization.id,
      company.name,
    ]);
    const input =
      calculatorInput && typeof calculatorInput === "object"
        ? (calculatorInput as Record<string, unknown>)
        : null;
    const [kase] = await sql.query<{ id: string }>(
      `insert into public.cases (company_id, organization_id, status, calculator_input) values ($1, $2, 'sber_podkladu', $3::jsonb) returning id`,
      [created.id, organization.id, input ? JSON.stringify(input) : null],
    );
    newCaseId = kase.id;
    return created.id;
  });
  // Měření až po dokončení transakce (jiné spojení).
  if (newCaseId) await recordFunnel("ico_entered", newCaseId);
  return companyId;
}

/** Krok účel: uloží účel a částku; možný spotřebitelský účel označí a předá poradci k posouzení. */
export async function savePurpose(
  session: Session,
  input: {
    purpose: string;
    description: string;
    amount: number;
    consumer: { flagged: boolean; reasons: string[] };
  },
) {
  const db = await getDb();
  const caseId = await db.asUser(dbClaims(session), async (sql) => {
    const [row] = await sql.query<{ id: string; status: string }>(
      `update public.cases c set purpose_category = $2, purpose_description = $3, requested_amount = $4
         from public.memberships m
        where m.organization_id = c.organization_id and m.profile_id = $1
          and c.status in ('sber_podkladu', 'vysledek') and c.status <> 'uzavreno'
        returning c.id, c.status`,
      [
        session.userId,
        input.purpose === "osobni" ? null : input.purpose,
        input.description,
        input.amount,
      ],
    );
    return row?.id ?? null;
  });
  if (!caseId) throw new Error("Případ nelze upravit");
  if (!input.consumer.flagged) return { caseId, flagged: false };

  // Příznak a stav „k posouzení“ nastavuje server (klient na ně nemá právo) – po ověření přístupu výše.
  await db.asSystem(async (sql) => {
    const reason = `Možný spotřebitelský účel: ${input.consumer.reasons.join(", ")}`;
    const [current] = await sql.query<{ status: string }>(
      `update public.cases set consumer_purpose_flag = true, consumer_purpose_reason = $2, status = 'k_posouzeni'
        where id = $1 and status = 'sber_podkladu' returning status`,
      [caseId, reason],
    );
    if (current) {
      await sql.query(
        "insert into public.case_status_history (case_id, from_status, to_status, changed_by, reason) values ($1, 'sber_podkladu', 'k_posouzeni', null, $2)",
        [caseId, reason],
      );
    }
  });
  return { caseId, flagged: true };
}
