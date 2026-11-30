import "server-only";
import { getDb } from "../db";
import { dbClaims, type Session } from "../auth/session";
import type { RegistryCompany } from "../registries/ares";

export type FirmState = {
  organization: { id: string; name: string } | null;
  company: {
    id: string;
    ico: string;
    name: string;
    legal_form: string | null;
    address: { text?: string };
  } | null;
  activeCase: {
    id: string;
    status: string;
    purpose_category: string | null;
    requested_amount: string | null;
    calculator_input: unknown;
  } | null;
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
    const [company] = await sql.query<NonNullable<FirmState["company"]>>(
      "select id, ico, name, legal_form, address from public.companies where organization_id = $1 and deleted_at is null order by created_at limit 1",
      [organization.id],
    );
    const [activeCase] = company
      ? await sql.query<NonNullable<FirmState["activeCase"]>>(
          "select id, status, purpose_category, requested_amount, calculator_input from public.cases where company_id = $1 and status <> 'uzavreno' order by created_at desc limit 1",
          [company.id],
        )
      : [];
    return { organization, company: company ?? null, activeCase: activeCase ?? null };
  });
}

/** Kam má firma pokračovat (po přihlášení rovnou do dalšího kroku, ne na prázdný dashboard). */
export async function nextFirmStep(session: Session) {
  const state = await firmState(session);
  if (!state.company) return "/firma/pruvodce/ico";
  return "/firma/pruvodce/ucel";
}

/** Krok IČO: založí firmu a případ (přes RLS jako uživatel). */
export async function createCompanyAndCase(
  session: Session,
  registry: RegistryCompany,
  calculatorInput: unknown,
) {
  const db = await getDb();
  return db.asUser(dbClaims(session), async (sql) => {
    const [organization] = await sql.query<{ id: string }>(
      `select o.id from public.organizations o join public.memberships m on m.organization_id = o.id
        where m.profile_id = $1 and o.type = 'client' and m.role in ('owner','member') order by m.created_at limit 1`,
      [session.userId],
    );
    if (!organization) throw new Error("Účet nemá firmu");
    const [existing] = await sql.query<{ id: string }>(
      "select id from public.companies where organization_id = $1 and ico = $2",
      [organization.id, registry.ico],
    );
    if (existing) return existing.id;
    const [company] = await sql.query<{ id: string }>(
      `insert into public.companies (organization_id, ico, name, legal_form, is_natural_person, address, founded_on,
         registry_data, registry_flags, registry_checked_at, authority_confirmed_at, source)
       values ($1, $2, $3, $4, $5, $6::jsonb, $7, $8::jsonb, $9::jsonb, now(), now(), $10) returning id`,
      [
        organization.id,
        registry.ico,
        registry.name,
        registry.legalForm,
        registry.isNaturalPerson,
        JSON.stringify({ text: registry.address }),
        registry.foundedOn,
        JSON.stringify(registry),
        JSON.stringify(registry.flags),
        registry.source,
      ],
    );
    await sql.query("update public.organizations set name = $2 where id = $1", [
      organization.id,
      registry.name,
    ]);
    const input =
      calculatorInput && typeof calculatorInput === "object"
        ? (calculatorInput as Record<string, unknown>)
        : null;
    const purpose =
      typeof input?.purpose === "string" && input.purpose !== "osobni" ? input.purpose : null;
    await sql.query(
      `insert into public.cases (company_id, organization_id, status, purpose_category, calculator_input)
       values ($1, $2, 'sber_podkladu', $3, $4::jsonb)`,
      [company.id, organization.id, purpose, input ? JSON.stringify(input) : null],
    );
    return company.id;
  });
}
