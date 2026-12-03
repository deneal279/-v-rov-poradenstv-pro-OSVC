import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { as, createTestDb, ids, seedFixtures, type Claims } from "./harness";

/**
 * Pro každou tabulku: jiná firma a nepřiřazený poradce data neuvidí ani nezmění.
 * Navíc: přiřazený poradce bez 2FA (aal1) nevidí nic, firma nemůže měnit chráněné sloupce.
 */

let db: PGlite;
let f: Awaited<ReturnType<typeof seedFixtures>>;

const firmA: Claims = { sub: ids.firmA };
const firmB: Claims = { sub: ids.firmB };
const advisorAssigned: Claims = { sub: ids.advisor1, aal: "aal2" };
const advisorAssignedNoMfa: Claims = { sub: ids.advisor1, aal: "aal1" };
const advisorOther: Claims = { sub: ids.advisor2, aal: "aal2" };
const admin: Claims = { sub: ids.admin, aal: "aal2" };
const adminNoMfa: Claims = { sub: ids.admin, aal: "aal1" };

const outsiders: Array<[string, Claims]> = [
  ["jiná firma", firmB],
  ["nepřiřazený poradce", advisorOther],
  ["přiřazený poradce bez 2FA", advisorAssignedNoMfa],
];

async function count(claims: Claims | "anon", sql: string, params: unknown[] = []) {
  const { rows, error } = await as<{ n: number }>(
    db,
    claims,
    `select count(*)::int as n from (${sql}) q`,
    params,
  );
  if (error) throw new Error(error);
  return rows[0].n;
}

async function affected(claims: Claims, sql: string, params: unknown[] = []) {
  const { rows, error } = await as(db, claims, `${sql} returning 1`, params);
  return { n: rows.length, error };
}

beforeAll(async () => {
  db = await createTestDb();
  f = await seedFixtures(db);
}, 60_000);

describe("základní předpoklady", () => {
  it("RLS je zapnuté na všech tabulkách ve schématu public", async () => {
    const { rows } = await db.query<{ relname: string }>(
      "select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity",
    );
    expect(rows).toEqual([]);
  });

  it("vlastník firmy A vidí svá data", async () => {
    expect(await count(firmA, "select * from public.cases where id = $1", [f.caseA])).toBe(1);
    expect(await count(firmA, "select * from public.companies where id = $1", [f.companyA])).toBe(
      1,
    );
  });

  it("anonym nevidí nic kromě publikovaných textů souhlasů", async () => {
    expect(await count("anon", "select * from public.consent_versions")).toBe(3);
    const { error } = await as(db, "anon", "select * from public.cases");
    expect(error).toMatch(/permission denied/);
  });
});

describe("organizations", () => {
  it.each(outsiders)("%s nevidí organizaci firmy A", async (_, who) => {
    expect(await count(who, "select * from public.organizations where id = $1", [f.orgA])).toBe(0);
  });
  it.each(outsiders)("%s ji nezmění", async (_, who) => {
    expect(
      (await affected(who, "update public.organizations set name = 'X' where id = $1", [f.orgA])).n,
    ).toBe(0);
  });
  it("přiřazený poradce s 2FA organizaci vidí", async () => {
    expect(
      await count(advisorAssigned, "select * from public.organizations where id = $1", [f.orgA]),
    ).toBe(1);
  });
  it("firma si nemůže založit organizaci", async () => {
    expect(
      (
        await affected(
          firmA,
          "insert into public.organizations (type, name) values ('client', 'X')",
        )
      ).error,
    ).toMatch(/row-level security/);
  });
});

describe("profiles", () => {
  it.each(outsiders)("%s nevidí profil majitele firmy A", async (_, who) => {
    expect(await count(who, "select * from public.profiles where id = $1", [ids.firmA])).toBe(0);
  });
  it.each(outsiders)("%s profil nezmění", async (_, who) => {
    expect(
      (await affected(who, "update public.profiles set full_name = 'X' where id = $1", [ids.firmA]))
        .n,
    ).toBe(0);
  });
  it("kolega z firmy A profil vidí, přiřazený poradce také", async () => {
    expect(
      await count({ sub: ids.firmA2 }, "select * from public.profiles where id = $1", [ids.firmA]),
    ).toBe(1);
    expect(
      await count(advisorAssigned, "select * from public.profiles where id = $1", [ids.firmA]),
    ).toBe(1);
  });
  it("nikdo si sám nenastaví roli ani admina", async () => {
    expect(
      (
        await affected(firmA, "update public.profiles set is_platform_admin = true where id = $1", [
          ids.firmA,
        ])
      ).error,
    ).toMatch(/permission denied/);
    expect(
      (
        await affected(firmA, "update public.profiles set app_role = 'admin' where id = $1", [
          ids.firmA,
        ])
      ).error,
    ).toMatch(/permission denied/);
  });
});

describe("memberships", () => {
  it.each(outsiders)("%s nevidí členství firmy A", async (_, who) => {
    expect(
      await count(who, "select * from public.memberships where organization_id = $1", [f.orgA]),
    ).toBe(0);
  });
  it.each(outsiders)("%s se nepřidá do firmy A", async (_, who) => {
    const { error } = await affected(
      who,
      "insert into public.memberships (organization_id, profile_id, role) values ($1, $2, 'member')",
      [f.orgA, who.sub],
    );
    expect(error).toMatch(/row-level security/);
  });
  it("ani člen firmy si nepřidá dalšího člena (jen admin)", async () => {
    const { error } = await affected(
      firmA,
      "insert into public.memberships (organization_id, profile_id, role) values ($1, $2, 'member')",
      [f.orgA, ids.firmB],
    );
    expect(error).toMatch(/row-level security/);
  });
});

describe("companies", () => {
  it.each(outsiders)("%s nevidí firmu A", async (_, who) => {
    expect(await count(who, "select * from public.companies where id = $1", [f.companyA])).toBe(0);
  });
  it.each(outsiders)("%s firmu A nezmění", async (_, who) => {
    expect(
      (await affected(who, "update public.companies set name = 'X' where id = $1", [f.companyA])).n,
    ).toBe(0);
  });
  it("jiná firma nezaloží firmu do organizace A", async () => {
    const { error } = await affected(
      firmB,
      "insert into public.companies (organization_id, ico, name) values ($1, '25596641', 'X')",
      [f.orgA],
    );
    expect(error).toMatch(/row-level security/);
  });
  it("přiřazený poradce s 2FA firmu A vidí, ale nemění", async () => {
    expect(
      await count(advisorAssigned, "select * from public.companies where id = $1", [f.companyA]),
    ).toBe(1);
    expect(
      (
        await affected(advisorAssigned, "update public.companies set name = 'X' where id = $1", [
          f.companyA,
        ])
      ).n,
    ).toBe(0);
  });
});

describe("cases", () => {
  it.each(outsiders)("%s nevidí případ A", async (_, who) => {
    expect(await count(who, "select * from public.cases where id = $1", [f.caseA])).toBe(0);
  });
  it.each(outsiders)("%s případ A nezmění", async (_, who) => {
    expect(
      (
        await affected(who, "update public.cases set purpose_description = 'X' where id = $1", [
          f.caseA,
        ])
      ).n,
    ).toBe(0);
  });
  it.each(outsiders)("%s nezmění stav případu A", async (_, who) => {
    const { error } = await as(db, who, "select public.transition_case_status($1, 'v_kontrole')", [
      f.caseA,
    ]);
    expect(error).toMatch(/odepřen|neexistuje|povolený/);
  });
  it("jiná firma nezaloží případ k firmě A", async () => {
    const { error } = await affected(
      firmB,
      "insert into public.cases (company_id, organization_id) values ($1, $2)",
      [f.companyA, f.orgA],
    );
    expect(error).toMatch(/row-level security/);
  });
  it("firma nemůže přímo měnit stav ani poradce", async () => {
    expect(
      (
        await affected(firmA, "update public.cases set status = 'schvaleno' where id = $1", [
          f.caseA,
        ])
      ).error,
    ).toMatch(/permission denied/);
    expect(
      (
        await affected(firmA, "update public.cases set assigned_advisor_id = $2 where id = $1", [
          f.caseA,
          ids.firmA,
        ])
      ).error,
    ).toMatch(/permission denied/);
  });
  it("firma nezaloží případ rovnou ve stavu „schváleno“ ani s poradcem", async () => {
    expect(
      (
        await affected(
          firmB,
          "insert into public.cases (company_id, organization_id, status) values ($1, $2, 'schvaleno')",
          [f.companyB, f.orgB],
        )
      ).error,
    ).toMatch(/row-level security/);
  });
  it("přiřazený poradce s 2FA vidí případ a smí povolený přechod", async () => {
    expect(
      await count(advisorAssigned, "select * from public.cases where id = $1", [f.caseA]),
    ).toBe(1);
    const { rows, error } = await as<{ status: string }>(
      db,
      advisorAssigned,
      "select (public.transition_case_status($1, 'v_kontrole')).status",
      [f.caseA],
    );
    expect(error).toBeNull();
    expect(rows[0].status).toBe("v_kontrole");
  });
  it("nepovolený přechod odmítne i přiřazenému poradci", async () => {
    const { error } = await as(
      db,
      advisorAssigned,
      "select public.transition_case_status($1, 'nacerpano')",
      [f.caseA],
    );
    expect(error).toMatch(/není pro roli/);
  });
  it("firma smí jen svůj přechod", async () => {
    const { error } = await as(
      db,
      firmA,
      "select public.transition_case_status($1, 'v_kontrole')",
      [f.caseA],
    );
    expect(error).toMatch(/není pro roli firma/);
  });
});

describe("case_status_history", () => {
  it.each(outsiders)("%s nevidí historii případu A", async (_, who) => {
    expect(
      await count(who, "select * from public.case_status_history where case_id = $1", [f.caseA]),
    ).toBe(0);
  });
  it("nikdo do historie nezapíše ani ji nezmění", async () => {
    expect(
      (
        await affected(
          firmA,
          "insert into public.case_status_history (case_id, to_status) values ($1, 'schvaleno')",
          [f.caseA],
        )
      ).error,
    ).toMatch(/permission denied/);
    expect(
      (
        await affected(
          admin,
          "update public.case_status_history set reason = 'x' where case_id = $1",
          [f.caseA],
        )
      ).error,
    ).toMatch(/permission denied/);
  });
  it("přiřazený poradce historii vidí", async () => {
    expect(
      await count(advisorAssigned, "select * from public.case_status_history where case_id = $1", [
        f.caseA,
      ]),
    ).toBeGreaterThan(0);
  });
});

describe("consent_versions", () => {
  it("firma ani poradce nevloží novou verzi", async () => {
    for (const who of [firmA, advisorAssigned]) {
      const { error } = await affected(
        who,
        "insert into public.consent_versions (consent_type, version, title, body_md) values ('marketing', 9, 't', 'b')",
      );
      expect(error).toMatch(/row-level security/);
    }
  });
  it("publikovanou verzi nezmění ani admin", async () => {
    const { error } = await affected(
      admin,
      "update public.consent_versions set body_md = 'změna' where consent_type = 'marketing' and version = 1",
    );
    expect(error).toMatch(/nelze měnit/);
  });
  it("admin bez 2FA nevloží verzi", async () => {
    const { error } = await affected(
      adminNoMfa,
      "insert into public.consent_versions (consent_type, version, title, body_md) values ('marketing', 9, 't', 'b')",
    );
    expect(error).toMatch(/row-level security/);
  });
});

describe("consents", () => {
  it.each(outsiders)("%s nevidí souhlasy majitele firmy A", async (_, who) => {
    expect(
      await count(who, "select * from public.consents where profile_id = $1", [ids.firmA]),
    ).toBe(0);
  });
  it("souhlasy zapisuje jen server – klient nevloží ani vlastní, nikdo je nezmění", async () => {
    const version = (
      await db.query<{ id: string }>(
        "select id from public.consent_versions where consent_type = 'marketing'",
      )
    ).rows[0].id;
    expect(
      (
        await affected(
          firmA,
          "insert into public.consents (profile_id, consent_version_id, granted) values ($1, $2, true)",
          [ids.firmA, version],
        )
      ).error,
    ).toMatch(/permission denied/);
    expect(
      (
        await affected(firmA, "update public.consents set granted = false where profile_id = $1", [
          ids.firmA,
        ])
      ).error,
    ).toMatch(/permission denied/);
    expect(
      (await affected(firmA, "delete from public.consents where profile_id = $1", [ids.firmA]))
        .error,
    ).toMatch(/permission denied/);
  });
  it("souhlasy jsou append-only i pro vlastníka databáze", async () => {
    await expect(db.query("update public.consents set granted = false")).rejects.toThrow(
      /append-only/,
    );
  });
  it("firma vidí svůj stav souhlasů", async () => {
    expect(
      await count(firmA, "select * from public.consent_state where profile_id = $1", [ids.firmA]),
    ).toBe(1);
    expect(
      await count(firmA, "select * from public.consent_state where profile_id = $1", [ids.firmB]),
    ).toBe(0);
  });
});

describe("audit_log", () => {
  it.each(outsiders)("%s nevidí audit firmy A", async (_, who) => {
    expect(
      await count(who, "select id from public.audit_log where organization_id = $1", [f.orgA]),
    ).toBe(0);
  });
  it("nikdo z klientů do auditu nezapíše ani ho nezmění", async () => {
    expect(
      (await affected(firmA, "insert into public.audit_log (action) values ('x')")).error,
    ).toMatch(/permission denied/);
    expect((await affected(admin, "delete from public.audit_log")).error).toMatch(
      /permission denied/,
    );
  });
  it("audit je append-only i pro vlastníka databáze", async () => {
    await expect(db.query("delete from public.audit_log")).rejects.toThrow(/append-only/);
  });
  it("cizí firma si nezaloguje zobrazení případu A", async () => {
    const { error } = await as(db, firmB, "select public.log_view('case.view', 'cases', $1, $1)", [
      f.caseA,
    ]);
    expect(error).toMatch(/odepřen/);
  });
  it("firma A vidí audit své organizace", async () => {
    expect(
      await count(firmA, "select id from public.audit_log where organization_id = $1", [f.orgA]),
    ).toBeGreaterThan(0);
  });
});

describe("invitations", () => {
  it.each([
    ...outsiders,
    ["firma A", firmA] as [string, Claims],
    ["admin bez 2FA", adminNoMfa] as [string, Claims],
  ])("%s pozvánky nevidí ani nevytvoří", async (_, who) => {
    expect(await count(who, "select * from public.invitations")).toBe(0);
    const { error } = await affected(
      who,
      "insert into public.invitations (email, role, token_hash, expires_at) values ('x@y.cz', 'admin', 'z', now())",
    );
    expect(error).toMatch(/row-level security/);
  });
  it("admin s 2FA pozvánky spravuje", async () => {
    expect(await count(admin, "select * from public.invitations")).toBe(3);
  });
});

describe("data_requests", () => {
  it.each(outsiders)("%s nevidí žádosti firmy A", async (_, who) => {
    expect(
      await count(who, "select * from public.data_requests where profile_id = $1", [ids.firmA]),
    ).toBe(0);
  });
  it("jiná firma nepodá žádost za majitele firmy A ani ji nevyřídí", async () => {
    expect(
      (
        await affected(
          firmB,
          "insert into public.data_requests (profile_id, request_type) values ($1, 'vymaz')",
          [ids.firmA],
        )
      ).error,
    ).toMatch(/row-level security/);
    expect(
      (
        await affected(
          firmB,
          "update public.data_requests set status = 'vyrizeno' where profile_id = $1",
          [ids.firmA],
        )
      ).n,
    ).toBe(0);
  });
  it("firma si nemůže vlastní žádost sama označit za vyřízenou", async () => {
    expect(
      (
        await affected(
          firmA,
          "update public.data_requests set status = 'vyrizeno' where profile_id = $1",
          [ids.firmA],
        )
      ).n,
    ).toBe(0);
  });
});

describe("registrace a pozvánky", () => {
  it("uživatel bez pozvánky je vždy firma, i když si do metadat napíše roli", async () => {
    await db.exec("begin");
    await db.exec(
      `insert into auth.users (id, email, raw_user_meta_data) values ('99999999-0000-4000-8000-000000000001', 'hacker@x.test', '{"role":"admin","invitation_id":"f0000000-0000-4000-8000-000000000003"}')`,
    );
    const { rows } = await db.query<{ app_role: string; is_platform_admin: boolean }>(
      "select app_role, is_platform_admin from public.profiles where email = 'hacker@x.test'",
    );
    await db.exec("rollback");
    expect(rows[0]).toEqual({ app_role: "firma", is_platform_admin: false });
  });
  it("pozvánku nelze použít pro jiný e-mail", async () => {
    await db.exec("begin");
    await db.query(
      "insert into public.invitations (id, email, role, organization_id, token_hash, expires_at) values ('f0000000-0000-4000-8000-000000000009', 'spravny@x.test', 'poradce', $1, 'h9', now() + interval '1 day')",
      [ids.advisoryOrg],
    );
    await expect(
      db.exec(
        `insert into auth.users (email, raw_app_meta_data) values ('jiny@x.test', '{"invitation_id":"f0000000-0000-4000-8000-000000000009"}')`,
      ),
    ).rejects.toThrow(/neplatná/);
    await db.exec("rollback");
  });
});

describe("dokumenty a vytěžené hodnoty", () => {
  let docA: string;
  beforeAll(async () => {
    const [row] = (
      await db.query<{ id: string }>(
        `insert into public.documents (case_id, organization_id, uploaded_by, doc_type, storage_path, original_filename, mime_type, size_bytes, sha256)
         values ($1, $2, $3, 'rozvaha', 'a/b/c', 'rozvaha.pdf', 'application/pdf', 1000, 'x') returning id`,
        [f.caseA, f.orgA, ids.firmA],
      )
    ).rows;
    docA = row.id;
    await db.query(
      `insert into public.extracted_values (case_id, document_id, field_key, label, value_numeric, ai_value_numeric, confidence)
       values ($1, $2, 'aktiva_celkem', 'Aktiva celkem', 1000, 1000, 0.9)`,
      [f.caseA, docA],
    );
    await db.query(
      "insert into public.checklist_items (case_id, code, doc_type, title, help, required) values ($1, 'rozvaha', 'rozvaha', 'Rozvaha', 'x', true), ($1, 'nabidka', 'nabidka_faktura', 'Nabídka', 'x', false)",
      [f.caseA],
    );
    await db.query(
      "insert into public.jobs (job_type, case_id, document_id) values ('extract_document', $1, $2)",
      [f.caseA, docA],
    );
    await db.query(
      "insert into public.ai_usage (case_id, document_id, operation, model, cost_usd, outcome) values ($1, $2, 'extract', 'claude-opus-5-5', 0.01, 'ok')",
      [f.caseA, docA],
    );
    // Případ A je ve stavu „v_kontrole“ po testu přechodu – pro editační testy vrátíme „sber_podkladu“.
    await db.query("update public.cases set status = 'sber_podkladu' where id = $1", [f.caseA]);
  });

  for (const [table, where] of [
    ["documents", "case_id = $1"],
    ["extracted_values", "case_id = $1"],
    ["checklist_items", "case_id = $1"],
    ["jobs", "case_id = $1"],
  ] as const) {
    it.each(outsiders)(`%s nevidí ${table} případu A`, async (_, who) => {
      expect(await count(who, `select * from public.${table} where ${where}`, [f.caseA])).toBe(0);
    });
  }

  it.each(outsiders)("%s nezmění ani nesmaže dokument a hodnoty firmy A", async (_, who) => {
    expect(
      (
        await affected(who, "update public.documents set doc_type = 'ostatni' where id = $1", [
          docA,
        ])
      ).n,
    ).toBe(0);
    expect((await affected(who, "delete from public.documents where id = $1", [docA])).n).toBe(0);
    expect(
      (
        await affected(
          who,
          "update public.extracted_values set status = 'potvrzeno' where document_id = $1",
          [docA],
        )
      ).n,
    ).toBe(0);
    expect(
      (
        await affected(
          who,
          "update public.checklist_items set status = 'nepotrebuji' where case_id = $1",
          [f.caseA],
        )
      ).n,
    ).toBe(0);
  });

  it("jiná firma nenahraje dokument k případu A", async () => {
    const { error } = await affected(
      firmB,
      "insert into public.documents (case_id, organization_id, uploaded_by, storage_path, original_filename, mime_type, size_bytes, sha256) values ($1, $2, $3, 'z', 'x.pdf', 'application/pdf', 1, 'y')",
      [f.caseA, f.orgA, ids.firmB],
    );
    expect(error).toMatch(/row-level security/);
  });

  it("firma A potvrdí hodnotu; nemůže měnit stav zpracování ani AI hodnotu", async () => {
    expect(
      (
        await affected(
          firmA,
          "update public.extracted_values set status = 'potvrzeno' where document_id = $1",
          [docA],
        )
      ).n,
    ).toBe(1);
    expect(
      (
        await affected(
          firmA,
          "update public.extracted_values set ai_value_numeric = 5 where document_id = $1",
          [docA],
        )
      ).error,
    ).toMatch(/permission denied/);
    expect(
      (
        await affected(
          firmA,
          "update public.documents set status = 'zkontrolovano' where id = $1",
          [docA],
        )
      ).error,
    ).toMatch(/permission denied/);
  });

  it("povinnou položku checklistu firma neodškrtne jako „nepotřebuji“", async () => {
    expect(
      (
        await affected(
          firmA,
          "update public.checklist_items set status = 'nepotrebuji' where case_id = $1 and code = 'rozvaha'",
          [f.caseA],
        )
      ).n,
    ).toBe(0);
    expect(
      (
        await affected(
          firmA,
          "update public.checklist_items set status = 'nepotrebuji' where case_id = $1 and code = 'nabidka'",
          [f.caseA],
        )
      ).n,
    ).toBe(1);
  });

  it("náklady AI vidí jen admin a přiřazený poradce, firma ne", async () => {
    expect(await count(firmA, "select * from public.ai_usage where case_id = $1", [f.caseA])).toBe(
      0,
    );
    expect(
      await count(advisorOther, "select * from public.ai_usage where case_id = $1", [f.caseA]),
    ).toBe(0);
    expect(
      await count(advisorAssigned, "select * from public.ai_usage where case_id = $1", [f.caseA]),
    ).toBe(1);
    expect(await count(admin, "select * from public.ai_usage where case_id = $1", [f.caseA])).toBe(
      1,
    );
  });

  it("do výpočtu jde jen potvrzená hodnota (pohled confirmed_values)", async () => {
    await db.exec("begin");
    await db.query("update public.extracted_values set status = 'navrh' where document_id = $1", [
      docA,
    ]);
    const before = (
      await db.query("select * from public.confirmed_values where document_id = $1", [docA])
    ).rows.length;
    await db.query(
      "update public.extracted_values set status = 'potvrzeno' where document_id = $1",
      [docA],
    );
    const after = (
      await db.query("select * from public.confirmed_values where document_id = $1", [docA])
    ).rows.length;
    await db.exec("rollback");
    expect([before, after]).toEqual([0, 1]);
  });

  it("po předání poradci firma dokument nesmaže", async () => {
    await db.exec("begin");
    await db.query("update public.cases set status = 'predano' where id = $1", [f.caseA]);
    await db.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify({ sub: ids.firmA, role: "authenticated", aal: "aal1" }),
    ]);
    await db.exec("set local role authenticated");
    const deleted = (
      await db.query("delete from public.documents where id = $1 returning 1", [docA])
    ).rows.length;
    await db.exec("rollback");
    expect(deleted).toBe(0);
  });
});

describe("pravidla výpočtu a výsledky", () => {
  let analysisA: string;
  let rulesId: string;
  beforeAll(async () => {
    const [rules] = (
      await db.query<{ id: string }>(
        "insert into public.bank_rules (status, config) values ('publikovano', '{\"x\":1}') returning id",
      )
    ).rows;
    rulesId = rules.id;
    const [a] = (
      await db.query<{ id: string }>(
        `insert into public.analyses (case_id, rules_id, engine_version, input_hash, input, result, score, range_min, range_max)
         values ($1, $2, '1.0.0', 'h', '{}', '{}', 72, 100000, 200000) returning id`,
        [f.caseA, rulesId],
      )
    ).rows;
    analysisA = a.id;
  });

  it.each(outsiders)("%s nevidí výsledek případu A", async (_, who) => {
    expect(await count(who, "select * from public.analyses where case_id = $1", [f.caseA])).toBe(0);
  });

  it("firma A a přiřazený poradce výsledek vidí", async () => {
    expect(await count(firmA, "select * from public.analyses where id = $1", [analysisA])).toBe(1);
    expect(
      await count(advisorAssigned, "select * from public.analyses where id = $1", [analysisA]),
    ).toBe(1);
  });

  it("výsledek nikdo z klientů nezapíše ani nezmění", async () => {
    const insert = await as(
      db,
      firmA,
      "insert into public.analyses (case_id, engine_version, input_hash, input, result, score) values ($1, 'x', 'x', '{}', '{}', 100)",
      [f.caseA],
    );
    expect(insert.error).toBeTruthy();
    expect(
      (await affected(firmA, "update public.analyses set score = 100 where id = $1", [analysisA]))
        .n,
    ).toBe(0);
    await expect(
      db.query("update public.analyses set score = 100 where id = $1", [analysisA]),
    ).rejects.toThrow();
  });

  it("pravidla nevidí firma, vidí poradce a admin s 2FA", async () => {
    expect(await count(firmA, "select * from public.bank_rules")).toBe(0);
    expect(await count(advisorAssignedNoMfa, "select * from public.bank_rules")).toBe(0);
    expect(await count(advisorOther, "select * from public.bank_rules")).toBeGreaterThan(0);
    expect(await count(admin, "select * from public.bank_rules")).toBeGreaterThan(0);
  });

  it("pravidla mění jen admin s 2FA; publikovaná jdou jen archivovat", async () => {
    for (const who of [firmA, advisorOther, adminNoMfa]) {
      const r = await as(
        db,
        who,
        "insert into public.bank_rules (status, config, created_by) values ('koncept', '{}', $1)",
        [who.sub],
      );
      expect(r.error).toBeTruthy();
      expect(
        (await affected(who, "update public.bank_rules set note = 'x' where id = $1", [rulesId])).n,
      ).toBe(0);
    }
    const draft = await as<{ id: string }>(
      db,
      admin,
      "insert into public.bank_rules (status, config, created_by) values ('koncept', '{\"y\":2}', $1) returning id",
      [ids.admin],
    );
    expect(draft.error).toBeFalsy();
    const changed = await as(
      db,
      admin,
      "update public.bank_rules set config = '{\"z\":3}' where id = $1",
      [rulesId],
    );
    expect(changed.error).toMatch(/jen archivovat/);
    const direct = await as(
      db,
      admin,
      "insert into public.bank_rules (status, config, created_by) values ('publikovano', '{}', $1)",
      [ids.admin],
    );
    expect(direct.error).toBeTruthy();
  });
});

describe("balíčky, texty, ESG a notifikace", () => {
  let pkg: string;
  beforeAll(async () => {
    await db.query("update public.cases set status = 'vysledek' where id = $1", [f.caseA]);
    await db.query(
      "insert into public.package_texts (case_id, company_summary, purpose_text, draft_source, draft_company_summary, draft_purpose_text) values ($1, 'a', 'b', 'sablona', 'a', 'b')",
      [f.caseA],
    );
    await db.query(
      "insert into public.esg_answers (case_id, questionnaire_version, answers) values ($1, 'test', '{}')",
      [f.caseA],
    );
    const [row] = (
      await db.query<{ id: string }>(
        "insert into public.generated_packages (case_id, organization_id, version, storage_path, size_bytes, sha256, page_count) values ($1, $2, 1, 'x/y/balicek-1.pdf', 10, 'h', 3) returning id",
        [f.caseA, f.orgA],
      )
    ).rows;
    pkg = row.id;
  });

  for (const table of ["package_texts", "esg_answers", "generated_packages"]) {
    it.each(outsiders)(`%s nevidí ${table} případu A`, async (_, who) => {
      expect(await count(who, `select * from public.${table} where case_id = $1`, [f.caseA])).toBe(
        0,
      );
    });
  }

  it.each(outsiders)("%s nezmění texty ani ESG firmy A", async (_, who) => {
    expect(
      (
        await affected(
          who,
          "update public.package_texts set company_summary = 'x' where case_id = $1",
          [f.caseA],
        )
      ).n,
    ).toBe(0);
    expect(
      (
        await affected(
          who,
          "update public.esg_answers set answers = '{\"x\":1}' where case_id = $1",
          [f.caseA],
        )
      ).n,
    ).toBe(0);
  });

  it("firma A texty a ESG upraví, ale návrh AI ani verzi balíčku nezmění", async () => {
    const edit = await as<{ edited_by: string }>(
      db,
      firmA,
      "update public.package_texts set company_summary = 'Naše pekárna' where case_id = $1 returning edited_by",
      [f.caseA],
    );
    expect(edit.rows[0]?.edited_by).toBe(ids.firmA);
    const draft = await as(
      db,
      firmA,
      "update public.package_texts set draft_company_summary = 'x' where case_id = $1",
      [f.caseA],
    );
    expect(draft.error).toBeTruthy();
    expect(
      (
        await affected(
          firmA,
          'update public.esg_answers set answers = \'{"e1":"ano"}\' where case_id = $1',
          [f.caseA],
        )
      ).n,
    ).toBe(1);
    const insert = await as(
      db,
      firmA,
      "insert into public.generated_packages (case_id, organization_id, version, storage_path, size_bytes, sha256, page_count) values ($1, $2, 9, 'z', 1, 'h', 1)",
      [f.caseA, f.orgA],
    );
    expect(insert.error).toBeTruthy();
    await expect(
      db.query("update public.generated_packages set version = 2 where id = $1", [pkg]),
    ).rejects.toThrow();
  });

  it("přiřazený poradce s 2FA balíček vidí", async () => {
    await db.query("update public.cases set assigned_advisor_id = $2 where id = $1", [
      f.caseA,
      ids.advisor1,
    ]);
    expect(
      await count(advisorAssigned, "select * from public.generated_packages where id = $1", [pkg]),
    ).toBe(1);
  });

  it("změna stavu vytvoří notifikaci firmě; každý vidí jen své", async () => {
    const q =
      "select * from public.notifications where case_id = $1 and payload->>'to' = 'predano'";
    const beforeFirm = await count(firmA, q, [f.caseA]);
    const beforeAdvisor = await count(advisorAssigned, q, [f.caseA]);
    await db.query(
      "insert into public.case_status_history (case_id, from_status, to_status, changed_by) values ($1, 'vysledek', 'predano', $2)",
      [f.caseA, ids.firmA],
    );
    expect(await count(firmA, q, [f.caseA])).toBe(beforeFirm + 1);
    expect(await count(advisorAssigned, q, [f.caseA])).toBe(beforeAdvisor + 1);
    for (const [, who] of outsiders)
      expect(
        await count(who, "select * from public.notifications where profile_id = $1", [ids.firmA]),
      ).toBe(0);
    expect(
      (
        await affected(
          firmB,
          "update public.notifications set read_at = now() where profile_id = $1",
          [ids.firmA],
        )
      ).n,
    ).toBe(0);
    expect(
      (
        await affected(
          firmA,
          "update public.notifications set read_at = now() where profile_id = $1",
          [ids.firmA],
        )
      ).n,
    ).toBeGreaterThan(0);
  });
});

describe("aplikace poradce", () => {
  let teamId: string;
  beforeAll(async () => {
    await db.query("update public.cases set assigned_advisor_id = $2 where id = $1", [
      f.caseA,
      ids.advisor1,
    ]);
    const [team] = (
      await db.query<{ id: string }>(
        "insert into public.advisor_teams (organization_id, name) values ((select advisory_org_id from public.cases where id = $1 union select id from public.organizations where type = 'advisory' limit 1), 'Tým Morava') returning id",
        [f.caseA],
      )
    ).rows;
    teamId = team.id;
    await db.query(
      "insert into public.advisor_notes (case_id, author_id, body) values ($1, $2, 'Klient chce rychle')",
      [f.caseA, ids.advisor1],
    );
    await db.query(
      "insert into public.case_tasks (case_id, title, due_on, created_by) values ($1, 'Zavolat klientovi', current_date + 1, $2)",
      [f.caseA, ids.advisor1],
    );
    await db.query("insert into public.deals (case_id, amount) values ($1, 1000000)", [f.caseA]);
    await db.query(
      "insert into public.bank_providers (name, kind) values ('Ukázková banka', 'banka')",
    );
  });

  for (const table of ["advisor_notes", "case_tasks", "deals"]) {
    it.each(outsiders)(`%s nevidí ${table} případu A`, async (_, who) => {
      expect(await count(who, `select * from public.${table} where case_id = $1`, [f.caseA])).toBe(
        0,
      );
    });
    it(`firma nevidí interní ${table}`, async () => {
      expect(
        await count(firmA, `select * from public.${table} where case_id = $1`, [f.caseA]),
      ).toBe(0);
    });
  }

  it("přiřazený poradce s 2FA píše poznámky, úkoly a obchod; nepřiřazený ne", async () => {
    expect(
      (
        await as(
          db,
          advisorAssigned,
          "insert into public.advisor_notes (case_id, author_id, body) values ($1, $2, 'ok')",
          [f.caseA, ids.advisor1],
        )
      ).error,
    ).toBeFalsy();
    expect(
      (
        await as(
          db,
          advisorAssigned,
          "insert into public.advisor_notes (case_id, author_id, body) values ($1, $2, 'cizí autor')",
          [f.caseA, ids.advisor2],
        )
      ).error,
    ).toBeTruthy();
    expect(
      (
        await as(
          db,
          advisorOther,
          "insert into public.advisor_notes (case_id, author_id, body) values ($1, $2, 'x')",
          [f.caseA, ids.advisor2],
        )
      ).error,
    ).toBeTruthy();
    expect(
      (
        await as(
          db,
          advisorAssignedNoMfa,
          "insert into public.case_tasks (case_id, title, created_by) values ($1, 'x', $2)",
          [f.caseA, ids.advisor1],
        )
      ).error,
    ).toBeTruthy();
    expect(
      (
        await affected(
          advisorAssigned,
          "update public.deals set commission_amount = 5000 where case_id = $1",
          [f.caseA],
        )
      ).n,
    ).toBe(1);
    expect(
      (
        await affected(
          advisorOther,
          "update public.deals set commission_amount = 9 where case_id = $1",
          [f.caseA],
        )
      ).n,
    ).toBe(0);
    expect(
      (
        await affected(firmA, "update public.deals set commission_amount = 9 where case_id = $1", [
          f.caseA,
        ])
      ).n,
    ).toBe(0);
  });

  it("poznámky nejdou měnit ani mazat (jen přidávat)", async () => {
    expect(
      (
        await affected(
          advisorAssigned,
          "update public.advisor_notes set body = 'x' where case_id = $1",
          [f.caseA],
        )
      ).n,
    ).toBe(0);
    expect(
      (
        await affected(advisorAssigned, "delete from public.advisor_notes where case_id = $1", [
          f.caseA,
        ])
      ).n,
    ).toBe(0);
  });

  it("matici poskytovatelů vidí jen poradci a admin s 2FA, mění jen admin", async () => {
    expect(await count(firmA, "select * from public.bank_providers")).toBe(0);
    expect(await count(advisorAssignedNoMfa, "select * from public.bank_providers")).toBe(0);
    expect(await count(advisorOther, "select * from public.bank_providers")).toBeGreaterThan(0);
    expect(
      (await affected(advisorAssigned, "update public.bank_providers set notes = 'x'")).n,
    ).toBe(0);
    expect(
      (
        await affected(
          admin,
          "update public.bank_providers set notes = 'x' where name = 'Ukázková banka'",
        )
      ).n,
    ).toBe(1);
  });

  it("veřejný katalog: jen zveřejněné řádky bez interních sloupců; anon ani firma tabulku nečtou", async () => {
    await db.query(
      "insert into public.bank_providers (name, kind, public_visible, rate_from, rate_to, notes, min_score) values ('Veřejná banka', 'banka', true, 6.5, 9, 'interní tajné', 70)",
    );
    // Funkci volá jen server (vlastník); anon ji spustit nesmí.
    expect((await as(db, "anon", "select * from public.public_bank_catalog()")).error).toBeTruthy();
    const rows = (
      await db.query<Record<string, unknown>>("select * from public.public_bank_catalog()")
    ).rows;
    const names = rows.map((r) => r.name);
    expect(names).toContain("Veřejná banka");
    expect(names).not.toContain("Ukázková banka");
    for (const r of rows) {
      expect(r).not.toHaveProperty("notes");
      expect(r).not.toHaveProperty("min_score");
    }
    const direct = await as(db, "anon", "select * from public.bank_providers");
    expect(direct.error || direct.rows.length === 0).toBeTruthy();
    expect(await count(firmA, "select * from public.bank_providers")).toBe(0);
  });

  it("rozhodnutí o spotřebitelském účelu zapíše jen přiřazený poradce a nejde změnit", async () => {
    expect(
      (
        await as(
          db,
          firmA,
          "insert into public.consumer_purpose_decisions (case_id, decision, reason, decided_by) values ($1, 'podnikatelsky', 'Firma sama rozhodla', $2)",
          [f.caseA, ids.firmA],
        )
      ).error,
    ).toBeTruthy();
    expect(
      (
        await as(
          db,
          advisorAssigned,
          "insert into public.consumer_purpose_decisions (case_id, decision, reason, decided_by) values ($1, 'podnikatelsky', 'Stroj pro výrobu, ověřeno', $2)",
          [f.caseA, ids.advisor1],
        )
      ).error,
    ).toBeFalsy();
    await db.query(
      "insert into public.consumer_purpose_decisions (case_id, decision, reason, decided_by) values ($1, 'podnikatelsky', 'Stroj pro výrobu, ověřeno', $2)",
      [f.caseA, ids.advisor1],
    );
    await expect(
      db.query(
        "update public.consumer_purpose_decisions set decision = 'spotrebitelsky' where case_id = $1",
        [f.caseA],
      ),
    ).rejects.toThrow();
  });

  it("vedoucí týmu vidí případ svého týmu, člen týmu ne", async () => {
    await db.query("update public.cases set team_id = $2 where id = $1", [f.caseA, teamId]);
    await db.query(
      "insert into public.advisor_team_members (team_id, profile_id, role) values ($1, $2, 'clen')",
      [teamId, ids.advisor2],
    );
    expect(await count(advisorOther, "select * from public.cases where id = $1", [f.caseA])).toBe(
      0,
    );
    await db.query(
      "update public.advisor_team_members set role = 'vedouci' where team_id = $1 and profile_id = $2",
      [teamId, ids.advisor2],
    );
    expect(await count(advisorOther, "select * from public.cases where id = $1", [f.caseA])).toBe(
      1,
    );
    expect(
      await count(advisorOther, "select * from public.advisor_notes where case_id = $1", [f.caseA]),
    ).toBeGreaterThan(0);
    await db.query("delete from public.advisor_team_members where team_id = $1", [teamId]);
    await db.query("update public.cases set team_id = null where id = $1", [f.caseA]);
  });

  it("přiřazení případu a nový dokument vytvoří notifikaci poradci", async () => {
    const q = "select * from public.notifications where profile_id = $1 and kind = $2";
    const before = await count(advisorOther, q, [ids.advisor2, "novy_pripad"]);
    await db.query("update public.cases set assigned_advisor_id = $2 where id = $1", [
      f.caseA,
      ids.advisor2,
    ]);
    expect(await count(advisorOther, q, [ids.advisor2, "novy_pripad"])).toBe(before + 1);
    await db.query("update public.cases set status = 'v_kontrole' where id = $1", [f.caseA]);
    await db.query(
      "insert into public.documents (case_id, organization_id, uploaded_by, storage_path, original_filename, mime_type, size_bytes, sha256) values ($1, $2, $3, 'p/doplneni', 'doplneni.pdf', 'application/pdf', 10, 'zz')",
      [f.caseA, f.orgA, ids.firmA],
    );
    expect(await count(advisorOther, q, [ids.advisor2, "dokument_doplnen"])).toBe(1);
    await db.query("update public.cases set assigned_advisor_id = $2 where id = $1", [
      f.caseA,
      ids.advisor1,
    ]);
  });
});

describe("bezpečnostní audit – automatická kontrola všech tabulek", () => {
  const anonymous = "anon" as const;
  let caseTables: string[] = [];
  let orgTables: string[] = [];
  beforeAll(async () => {
    const cols = async (col: string) =>
      (
        await db.query<{ table_name: string }>(
          `select c.table_name from information_schema.columns c join information_schema.tables t
             on t.table_schema = c.table_schema and t.table_name = c.table_name and t.table_type = 'BASE TABLE'
           where c.table_schema = 'public' and c.column_name = $1 order by 1`,
          [col],
        )
      ).rows.map((r) => r.table_name);
    caseTables = await cols("case_id");
    orgTables = (await cols("organization_id")).filter((t) => !caseTables.includes(t));
  });

  it("pokrytí: kontrola zná všechny tabulky s daty případů", () => {
    expect(caseTables.length).toBeGreaterThanOrEqual(15);
    expect(caseTables).toEqual(
      expect.arrayContaining([
        "documents",
        "extracted_values",
        "analyses",
        "generated_packages",
        "advisor_notes",
        "deals",
        "audit_log",
      ]),
    );
  });

  it("cizí role nepřečte z žádné tabulky data případu A (přímé dotazy jako přes Supabase API)", async () => {
    const leaks: string[] = [];
    for (const table of caseTables) {
      for (const [name, who] of outsiders) {
        // Vlastní upozornění (profile_id = já) jsou povolená – jinak nic z případu A.
        const own = table === "notifications" ? " and profile_id <> auth.uid()" : "";
        const n = await count(who, `select 1 from public.${table} where case_id = $1${own}`, [
          f.caseA,
        ]).catch(() => 0);
        if (n > 0) leaks.push(`${name} → ${table} (${n})`);
      }
      const { rows } = await as<{ n: number }>(
        db,
        anonymous,
        `select count(*)::int as n from public.${table}`,
      );
      if ((rows[0]?.n ?? 0) > 0) leaks.push(`anon → ${table}`);
    }
    expect(leaks).toEqual([]);
  });

  it("cizí role nezmění ani nesmaže žádný řádek případu A", async () => {
    const changed: string[] = [];
    for (const table of caseTables) {
      for (const [name, who] of [...outsiders, ["anon", anonymous] as const]) {
        const del = await as(
          db,
          who as Claims,
          `delete from public.${table} where case_id = $1 returning 1`,
          [f.caseA],
        );
        if (del.rows.length) changed.push(`${name} smazal ${table}`);
        const upd = await as(
          db,
          who as Claims,
          `update public.${table} set case_id = case_id where case_id = $1 returning 1`,
          [f.caseA],
        );
        if (upd.rows.length) changed.push(`${name} změnil ${table}`);
      }
    }
    expect(changed).toEqual([]);
  });

  it("cizí role nevidí data organizace A ani v tabulkách bez případu", async () => {
    const leaks: string[] = [];
    for (const table of orgTables)
      for (const [name, who] of outsiders) {
        const n = await count(who, `select 1 from public.${table} where organization_id = $1`, [
          f.orgA,
        ]).catch(() => 0);
        if (n > 0) leaks.push(`${name} → ${table}`);
      }
    expect(leaks).toEqual([]);
  });

  it("anon: jediný grant je čtení textů souhlasů a nesmí spouštět žádnou funkci", async () => {
    const grants = await db.query<{ table_name: string; privilege_type: string }>(
      "select table_name, privilege_type from information_schema.role_table_grants where grantee = 'anon' and table_schema in ('public', 'private')",
    );
    expect(grants.rows).toEqual([{ table_name: "consent_versions", privilege_type: "SELECT" }]);
    const fns = await db.query(
      "select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'private') and has_function_privilege('anon', p.oid, 'execute')",
    );
    expect(fns.rows).toEqual([]);
    const authFns = await db.query<{ proname: string }>(
      "select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and has_function_privilege('authenticated', p.oid, 'execute') order by 1",
    );
    expect(authFns.rows.map((r) => r.proname)).not.toEqual(
      expect.arrayContaining(["purge_expired"]),
    );
    for (const forbidden of ["purge_expired", "write_audit", "rate_limit_hit", "ai_usage_last_day"])
      expect(authFns.rows.map((r) => r.proname)).not.toContain(forbidden);
    const usage = await db.query<{ ok: boolean }>(
      "select has_schema_privilege('anon', 'private', 'usage') as ok",
    );
    expect(usage.rows[0].ok).toBe(false);
  });

  it("každá tabulka v public má RLS a aspoň jednu politiku; pohledy běží s právy volajícího", async () => {
    const noRls = await db.query(
      "select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and relkind = 'r' and not relrowsecurity",
    );
    expect(noRls.rows).toEqual([]);
    const noPolicy = await db.query(
      "select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and relkind = 'r' and not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname)",
    );
    expect(noPolicy.rows).toEqual([]);
    const views = await db.query<{ relname: string; reloptions: string[] | null }>(
      "select relname, reloptions from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and relkind = 'v'",
    );
    for (const v of views.rows) expect(v.reloptions ?? []).toContain("security_invoker=true");
  });

  it("security definer funkce mají pevný search_path", async () => {
    const bad = await db.query<{ proname: string }>(
      `select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname in ('public', 'private') and p.prosecdef and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')`,
    );
    expect(bad.rows).toEqual([]);
  });

  it("log_view: bez případu ani s cizím případem nejde podvrhnout audit", async () => {
    expect(
      (
        await as(
          db,
          firmB,
          "select public.log_view('document.view', 'documents', gen_random_uuid(), null)",
        )
      ).error,
    ).toBeTruthy();
    expect(
      (await as(db, firmB, "select public.log_view('case.view', 'cases', $1, $1)", [f.caseA]))
        .error,
    ).toBeTruthy();
    expect(
      (
        await as(db, firmB, "select public.log_view('export.download', 'profiles', $1, null)", [
          ids.firmA,
        ])
      ).error,
    ).toBeTruthy();
    expect(
      (
        await as(db, firmA, "select public.log_view('export.download', 'profiles', $1, null)", [
          ids.firmA,
        ])
      ).error,
    ).toBeFalsy();
  });

  it("poradce bez 2FA nevidí ani vlastní upozornění", async () => {
    expect(await count(advisorAssignedNoMfa, "select 1 from public.notifications")).toBe(0);
    expect(await count(advisorAssigned, "select 1 from public.notifications")).toBeGreaterThan(0);
  });

  it("poradce bez 2FA ani firma nespustí přechod cizího případu", async () => {
    expect(
      (await as(db, firmB, "select public.transition_case_status($1, 'uzavreno', 'x')", [f.caseA]))
        .error,
    ).toBeTruthy();
    expect(
      (
        await as(
          db,
          advisorAssignedNoMfa,
          "select public.transition_case_status($1, 'uzavreno', 'x')",
          [f.caseA],
        )
      ).error,
    ).toBeTruthy();
    expect(
      (
        await as(db, anonymous, "select public.transition_case_status($1, 'uzavreno', 'x')", [
          f.caseA,
        ])
      ).error,
    ).toBeTruthy();
  });

  it("rozpočet AI: počítá volání a cenu případu za posledních 24 h (SEC-07)", async () => {
    await db.query(
      "insert into public.ai_usage (case_id, operation, model, cost_usd, outcome, created_at) values ($1, 'extract', 'm', 1.5, 'ok', now()), ($1, 'extract', 'm', 9, 'ok', now() - interval '2 days')",
      [f.caseB],
    );
    const r = await db.query<{ calls: number; cost: string }>(
      "select * from private.ai_usage_last_day($1)",
      [f.caseB],
    );
    expect(r.rows[0].calls).toBe(1);
    expect(Number(r.rows[0].cost)).toBe(1.5);
    expect(
      (await as(db, firmB, "select * from private.ai_usage_last_day($1)", [f.caseB])).error,
    ).toBeTruthy();
  });

  it("retence: purge_expired maže jen prošlá technická data", async () => {
    await db.query(
      "insert into private.rate_limits (bucket, window_start, hits) values ('stary', now() - interval '3 days', 1), ('novy', now(), 1)",
    );
    const r = await db.query<{ r: Record<string, number> }>("select private.purge_expired() as r");
    expect(r.rows[0].r.rate_limits).toBeGreaterThanOrEqual(1);
    const left = await db.query(
      "select bucket from private.rate_limits where bucket in ('stary', 'novy')",
    );
    expect(left.rows).toEqual([{ bucket: "novy" }]);
  });
});

describe("bezpečnostní audit – druhé kolo", () => {
  it("firma nečte IP adresy z auditu (ani svoje přes API – vydá je jen export)", async () => {
    await db.query(
      "insert into public.audit_log (actor_id, actor_role, action, organization_id, ip) values ($1, 'poradce', 'case.view', $2, '203.0.113.7')",
      [ids.advisor1, f.orgA],
    );
    expect(
      await count(firmA, "select 1 from public.audit_log where organization_id = $1", [f.orgA]),
    ).toBeGreaterThan(0);
    const ip = await as(db, firmA, "select ip from public.audit_log where organization_id = $1", [
      f.orgA,
    ]);
    expect(ip.error).toMatch(/permission denied/);
    const star = await as(db, firmA, "select * from public.audit_log limit 1");
    expect(star.error).toMatch(/permission denied/);
  });
});

describe("provoz: trychtýř a monitoring", () => {
  it("události trychtýře a služeb čte jen admin s 2FA", async () => {
    await db.query(
      "insert into public.funnel_events (event, case_id) values ('ico_entered', $1), ('signup', null)",
      [f.caseA],
    );
    await db.query(
      "insert into public.service_events (source, outcome, reason) values ('ares', 'error', 'timeout')",
    );
    for (const who of [firmA, firmB, advisorAssigned, adminNoMfa]) {
      expect(await count(who, "select 1 from public.funnel_events")).toBe(0);
      expect(await count(who, "select 1 from public.service_events")).toBe(0);
    }
    expect(await count(admin, "select 1 from public.funnel_events")).toBeGreaterThanOrEqual(2);
    expect(await count(admin, "select 1 from public.service_events")).toBeGreaterThanOrEqual(1);
    expect(
      (await as(db, firmA, "insert into public.funnel_events (event) values ('signup')")).error,
    ).toBeTruthy();
  });
  it("krok s případem se počítá jen jednou", async () => {
    await db.query(
      "insert into public.funnel_events (event, case_id) values ('ico_entered', $1) on conflict do nothing",
      [f.caseA],
    );
    const r = await db.query<{ n: number }>(
      "select count(*)::int as n from public.funnel_events where event = 'ico_entered' and case_id = $1",
      [f.caseA],
    );
    expect(r.rows[0].n).toBe(1);
  });
});
