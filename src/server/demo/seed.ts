import "server-only";
import type { Database } from "../db/types";
import { hashPassword } from "../auth/service";
import { DEMO_ACCOUNTS, DEMO_IDS, DEMO_PASSWORD } from "./accounts";
import { seedAdvisorBoard } from "./advisor-board";
import { seedReadyCase } from "./ready-case";

/** Naplní demo databázi SMYŠLENÝMI daty. */
export async function seedDemo(db: Database) {
  const password = await hashPassword(DEMO_PASSWORD);
  await db.asSystem(async (sql) => {
    await sql.query(
      "insert into public.organizations (id, type, name) values ($1, 'advisory', 'Finanční skupina Demo a.s.')",
      [DEMO_IDS.advisoryOrg],
    );

    for (const account of DEMO_ACCOUNTS) {
      let appMeta: Record<string, string> = {};
      if (account.role !== "firma") {
        const [inv] = await sql.query<{ id: string }>(
          `insert into public.invitations (email, role, organization_id, token_hash, expires_at)
           values ($1, $2, $3, $4, now() + interval '7 days') returning id`,
          [
            account.email,
            account.role,
            account.role === "poradce" ? DEMO_IDS.advisoryOrg : null,
            `seed-${account.id}`,
          ],
        );
        appMeta = { invitation_id: inv.id };
      }
      await sql.query(
        `insert into auth.users (id, email, encrypted_password, email_confirmed_at, raw_user_meta_data, raw_app_meta_data)
         values ($1, $2, $3, now(), $4::jsonb, $5::jsonb)`,
        [
          account.id,
          account.email,
          password,
          JSON.stringify({ full_name: account.name }),
          JSON.stringify(appMeta),
        ],
      );
      if (account.totpSecret) {
        await sql.query(
          "insert into demo_auth.mfa_factors (user_id, secret, verified_at) values ($1, $2, now())",
          [account.id, account.totpSecret],
        );
      }
    }
    await sql.query("update public.profiles set phone = '+420 777 123 456' where id = $1", [
      DEMO_IDS.petr,
    ]);

    const orgOf = async (id: string) =>
      (
        await sql.query<{ organization_id: string }>(
          "select organization_id from public.memberships where profile_id = $1",
          [id],
        )
      )[0].organization_id;
    const orgPetr = await orgOf(DEMO_IDS.petr);
    const orgTomas = await orgOf(DEMO_IDS.tomas);
    await sql.query(
      "update public.organizations set name = 'Strojírna Novák s.r.o.' where id = $1",
      [orgPetr],
    );
    await sql.query("update public.organizations set name = 'Tomáš Dvořák' where id = $1", [
      orgTomas,
    ]);

    const [companyPetr] = await sql.query<{ id: string }>(
      `insert into public.companies (organization_id, ico, name, legal_form, address, founded_on, source, registry_checked_at, authority_confirmed_at, registry_flags)
       values ($1, '12345687', 'Strojírna Novák s.r.o.', 'Společnost s ručením omezeným', '{"text":"Průmyslová 12, 602 00 Brno"}', '2017-03-01', 'demo', now(), now(), '{"insolvence":false,"nespolehlivy_platce_dph":false}')
       returning id`,
      [orgPetr],
    );
    const [companyTomas] = await sql.query<{ id: string }>(
      `insert into public.companies (organization_id, ico, name, legal_form, is_natural_person, tax_regime, address, founded_on, source, registry_checked_at, authority_confirmed_at, registry_flags)
       values ($1, '87654326', 'Tomáš Dvořák', 'Fyzická osoba podnikající', true, 'pausalni_vydaje', '{"text":"Lipová 7, 370 01 České Budějovice"}', '2022-05-15', 'demo', now(), now(), '{"insolvence":false,"nespolehlivy_platce_dph":false}')
       returning id`,
      [orgTomas],
    );
    await sql.query(
      `insert into public.cases (company_id, organization_id, status, purpose_category, requested_amount, assigned_advisor_id, advisory_org_id, handed_over_at)
       values ($1, $2, 'vysledek', 'stroje', 3000000, $3, $4, now() - interval '2 days')`,
      [companyPetr.id, orgPetr, DEMO_IDS.lucie, DEMO_IDS.advisoryOrg],
    );
    await sql.query(
      `insert into public.cases (company_id, organization_id, status, purpose_category, requested_amount)
       values ($1, $2, 'sber_podkladu', 'vozidla', 400000)`,
      [companyTomas.id, orgTomas],
    );

    const versions = await sql.query<{ id: string; consent_type: string }>(
      "select id, consent_type from public.consent_versions where version = 1",
    );
    const v = (type: string) => versions.find((x) => x.consent_type === type)!.id;
    const consent = (user: string, type: string, granted: boolean, ago: string) =>
      sql.query(
        `insert into public.consents (profile_id, consent_version_id, granted, ip, user_agent, source, created_at)
         values ($1, $2, $3, '192.0.2.10', 'Demo prohlížeč', 'registrace', now() - $4::interval)`,
        [user, v(type), granted, ago],
      );
    await seedReadyCase(sql, await orgOf(DEMO_IDS.martina));
    await sql.query(
      "insert into public.case_status_history (case_id, from_status, to_status, changed_by, created_at) select id, 'vysledek', 'predano', $1, now() - interval '2 days' from public.cases where organization_id = $2",
      [DEMO_IDS.petr, orgPetr],
    );
    // Případ vzniká ve stavu „výsledek“ (první záznam historie zapíše trigger) a předání je druhý krok –
    // jinak by historie i upozornění firmy byly zdvojené.
    await sql.query("update public.cases set status = 'predano' where organization_id = $1", [
      orgPetr,
    ]);
    await seedAdvisorBoard(sql);
    for (const user of [DEMO_IDS.petr, DEMO_IDS.tomas, DEMO_IDS.jana, DEMO_IDS.martina])
      await consent(user, "zpracovani_udaju", true, "10 days");
    await consent(DEMO_IDS.petr, "marketing", true, "10 days");
    await consent(DEMO_IDS.petr, "predani_poradci", true, "2 days");
  });
}
