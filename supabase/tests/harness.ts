import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

export const MIGRATIONS = readdirSync(join(root, "supabase/migrations"))
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => `supabase/migrations/${f}`);

export async function createTestDb() {
  const db = new PGlite();
  await db.exec(read("supabase/tests/00_supabase_shim.sql"));
  for (const file of MIGRATIONS) await db.exec(read(file));
  await db.exec(read("supabase/seed.sql"));
  return db;
}

export type Claims = { sub: string | null; aal?: "aal1" | "aal2" };

/**
 * Spustí dotaz jako konkrétní uživatel (role authenticated + JWT claims), stejně jako PostgREST.
 * Vše se vrátí zpět (rollback), testy se navzájem neovlivní.
 */
export async function as<T = Record<string, unknown>>(
  db: PGlite,
  claims: Claims | "anon",
  sql: string,
  params: unknown[] = [],
): Promise<{ rows: T[]; error: string | null }> {
  await db.exec("begin");
  try {
    if (claims === "anon") {
      await db.query("select set_config('request.jwt.claims', '{\"role\":\"anon\"}', true)");
      await db.exec("set local role anon");
    } else {
      const json = JSON.stringify({
        sub: claims.sub,
        role: "authenticated",
        aal: claims.aal ?? "aal1",
      });
      await db.query("select set_config('request.jwt.claims', $1, true)", [json]);
      await db.exec("set local role authenticated");
    }
    const result = await db.query<T>(sql, params);
    return { rows: result.rows, error: null };
  } catch (error) {
    return { rows: [], error: (error as Error).message };
  } finally {
    await db.exec("rollback");
  }
}

export const ids = {
  firmA: "a0000000-0000-4000-8000-000000000001",
  firmA2: "a0000000-0000-4000-8000-000000000002",
  firmB: "b0000000-0000-4000-8000-000000000001",
  advisor1: "c0000000-0000-4000-8000-000000000001",
  advisor2: "c0000000-0000-4000-8000-000000000002",
  admin: "d0000000-0000-4000-8000-000000000001",
  advisoryOrg: "e0000000-0000-4000-8000-000000000001",
};

/** Dvě firmy, dva poradci (jen první přiřazený k případu firmy A), admin. */
export async function seedFixtures(db: PGlite) {
  await db.exec(`
    insert into public.organizations (id, type, name) values ('${ids.advisoryOrg}', 'advisory', 'Finanční skupina Demo');
    insert into public.invitations (id, email, role, organization_id, token_hash, expires_at) values
      ('f0000000-0000-4000-8000-000000000001', 'lucie@poradce.test', 'poradce', '${ids.advisoryOrg}', 'h1', now() + interval '7 days'),
      ('f0000000-0000-4000-8000-000000000002', 'jan@poradce.test', 'poradce', '${ids.advisoryOrg}', 'h2', now() + interval '7 days'),
      ('f0000000-0000-4000-8000-000000000003', 'admin@platforma.test', 'admin', null, 'h3', now() + interval '7 days');
    insert into auth.users (id, email, raw_user_meta_data) values
      ('${ids.firmA}', 'petr@firma-a.test', '{"full_name":"Petr Novák"}'),
      ('${ids.firmB}', 'tomas@firma-b.test', '{"full_name":"Tomáš Dvořák"}');
    insert into auth.users (id, email, raw_app_meta_data) values
      ('${ids.advisor1}', 'lucie@poradce.test', '{"invitation_id":"f0000000-0000-4000-8000-000000000001"}'),
      ('${ids.advisor2}', 'jan@poradce.test', '{"invitation_id":"f0000000-0000-4000-8000-000000000002"}'),
      ('${ids.admin}', 'admin@platforma.test', '{"invitation_id":"f0000000-0000-4000-8000-000000000003"}');
  `);
  const orgOf = async (user: string) =>
    (
      await db.query<{ organization_id: string }>(
        "select organization_id from public.memberships where profile_id = $1",
        [user],
      )
    ).rows[0].organization_id;
  const orgA = await orgOf(ids.firmA);
  const orgB = await orgOf(ids.firmB);

  // Druhý člen firmy A
  await db.exec(
    `insert into auth.users (id, email) values ('${ids.firmA2}', 'jana@firma-a.test');`,
  );
  await db.query(
    "delete from public.organizations where id = (select organization_id from public.memberships where profile_id = $1)",
    [ids.firmA2],
  );
  await db.query(
    "insert into public.memberships (organization_id, profile_id, role) values ($1, $2, 'member')",
    [orgA, ids.firmA2],
  );

  const company = async (org: string, ico: string, name: string) =>
    (
      await db.query<{ id: string }>(
        "insert into public.companies (organization_id, ico, name) values ($1, $2, $3) returning id",
        [org, ico, name],
      )
    ).rows[0].id;
  const companyA = await company(orgA, "27082440", "Strojírna A s.r.o.");
  const companyB = await company(orgB, "00006947", "Firma B");
  const caseOf = async (companyId: string, org: string, status: string, advisor: string | null) =>
    (
      await db.query<{ id: string }>(
        "insert into public.cases (company_id, organization_id, status, assigned_advisor_id, advisory_org_id) values ($1, $2, $3, $4, $5) returning id",
        [companyId, org, status, advisor, advisor ? ids.advisoryOrg : null],
      )
    ).rows[0].id;
  const caseA = await caseOf(companyA, orgA, "predano", ids.advisor1);
  const caseB = await caseOf(companyB, orgB, "sber_podkladu", null);

  const version = (type: string) =>
    db
      .query<{ id: string }>(
        "select id from public.consent_versions where consent_type = $1 and version = 1",
        [type],
      )
      .then((r) => r.rows[0].id);
  await db.query(
    "insert into public.consents (profile_id, consent_version_id, granted, ip) values ($1, $2, true, '10.0.0.1')",
    [ids.firmA, await version("zpracovani_udaju")],
  );
  await db.query(
    "insert into public.consents (profile_id, consent_version_id, granted, ip) values ($1, $2, true, '10.0.0.2')",
    [ids.firmB, await version("zpracovani_udaju")],
  );
  await db.query(
    "insert into public.data_requests (profile_id, organization_id, request_type) values ($1, $2, 'export')",
    [ids.firmA, orgA],
  );
  await db.query(
    "insert into public.audit_log (actor_id, action, organization_id, case_id) values ($1, 'case.view', $2, $3)",
    [ids.firmA, orgA, caseA],
  );

  return { orgA, orgB, companyA, companyB, caseA, caseB };
}
