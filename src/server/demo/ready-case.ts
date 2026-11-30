import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Sql } from "../db/types";
import { FIELDS } from "../extraction/schemas";
import { demoFiles } from "../storage";
import { DEMO_IDS } from "./accounts";

const DIR = join(process.cwd(), "fixtures/dokumenty");

type Doc = {
  file: string;
  docType: keyof typeof FIELDS;
  mime: string;
  period: string;
  /** field_key → [hodnota, strana, citace] */
  values: Record<string, [number | string | null, number | null, string | null]>;
};

function fromSidecar(file: string): Doc["values"] {
  const canned = JSON.parse(readFileSync(join(DIR, `${file}.demo.json`), "utf8")) as {
    extraction: {
      fields: Record<
        string,
        { value: number | string | null; page: number | null; quote: string | null }
      >;
    };
  };
  return Object.fromEntries(
    Object.entries(canned.extraction.fields).map(([k, v]) => [k, [v.value, v.page, v.quote]]),
  );
}

/**
 * Demo: Pekárna Svoboda s.r.o. s nahranými a POTVRZENÝMI podklady (smyšlené),
 * aby šlo hned po přihlášení vidět výsledkovou obrazovku.
 */
export async function seedReadyCase(sql: Sql, orgId: string) {
  await sql.query("update public.organizations set name = 'Pekárna Svoboda s.r.o.' where id = $1", [
    orgId,
  ]);
  const [company] = await sql.query<{ id: string }>(
    `insert into public.companies (organization_id, ico, name, legal_form, address, founded_on, source, registry_checked_at, authority_confirmed_at, registry_flags, tax_regime)
     values ($1, '27074358', 'Pekárna Svoboda s.r.o.', 'Společnost s ručením omezeným', '{"text":"Pekařská 3, 779 00 Olomouc"}', '2015-04-01', 'demo', now(), now(),
             '{"insolvence":false,"nespolehlivy_platce_dph":false}', 'ucetnictvi') returning id`,
    [orgId],
  );
  const [kase] = await sql.query<{ id: string }>(
    `insert into public.cases (company_id, organization_id, status, purpose_category, purpose_description, requested_amount)
     values ($1, $2, 'sber_podkladu', 'stroje', 'Nová etážová pec, zvýší kapacitu o třetinu.', 1500000) returning id`,
    [company.id, orgId],
  );

  const docs: Doc[] = [
    {
      file: "vysledovka-2025.pdf",
      docType: "vysledovka",
      mime: "application/pdf",
      period: "2025",
      values: fromSidecar("vysledovka-2025.pdf"),
    },
    {
      file: "vysledovka-2024.pdf",
      docType: "vysledovka",
      mime: "application/pdf",
      period: "2024",
      values: fromSidecar("vysledovka-2024.pdf"),
    },
    {
      file: "rozvaha-2025.pdf",
      docType: "rozvaha",
      mime: "application/pdf",
      period: "2025",
      values: fromSidecar("rozvaha-2025.pdf"),
    },
    {
      file: "nabidka-pec.pdf",
      docType: "nabidka_faktura",
      mime: "application/pdf",
      period: "2026",
      values: fromSidecar("nabidka-pec.pdf"),
    },
    {
      file: "vypis-z-uctu-10-2026.csv",
      docType: "vypis_z_uctu",
      mime: "text/csv",
      period: "10/2026",
      values: {
        pocatecni_zustatek: [412_300, null, "Počáteční zůstatek;412 300,00"],
        konecny_zustatek: [499_000, null, "Konečný zůstatek;499 000,00"],
        prumerny_zustatek: [455_600, null, "Průměrný zůstatek;455 600,00"],
        prijmy_celkem: [1_284_500, null, "Připsáno celkem;1 284 500,00"],
        vydaje_celkem: [1_197_800, null, "Odepsáno celkem;1 197 800,00"],
        mesicni_splatky: [38_400, null, "Splátky úvěrů celkem;38 400,00"],
      },
    },
    {
      file: "prehled-uveru.xlsx",
      docType: "prehled_uveru",
      mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      period: "2026",
      values: {
        zustatek_uveru: [1_430_000, null, "Zůstatek úvěrů celkem;;1430000"],
        mesicni_splatky: [38_400, null, "Měsíční splátky celkem;;38400"],
        pocet_uveru: [2, null, "Počet úvěrů;;2"],
      },
    },
  ];

  for (const doc of docs) {
    const bytes = new Uint8Array(readFileSync(join(DIR, doc.file)));
    const path = `${orgId}/${kase.id}/${randomUUID()}`;
    demoFiles().set(path, { bytes, contentType: doc.mime });
    const [row] = await sql.query<{ id: string }>(
      `insert into public.documents (case_id, organization_id, uploaded_by, doc_type, doc_type_source, ai_doc_type, ai_type_confidence, period_label,
         storage_path, original_filename, mime_type, size_bytes, sha256, status)
       values ($1, $2, $3, $4, 'ai', $4, 0.95, $5, $6, $7, $8, $9, $10, 'zkontrolovano') returning id`,
      [
        kase.id,
        orgId,
        DEMO_IDS.martina,
        doc.docType,
        doc.period,
        path,
        doc.file,
        doc.mime,
        bytes.byteLength,
        createHash("sha256").update(bytes).digest("hex"),
      ],
    );
    for (const field of FIELDS[doc.docType]) {
      const [value, page, quote] = doc.values[field.key] ?? [null, null, null];
      const numeric = typeof value === "number" ? value : null;
      const text = typeof value === "string" ? value : null;
      await sql.query(
        `insert into public.extracted_values (case_id, document_id, field_key, label, unit, period_label, value_numeric, value_text,
           ai_value_numeric, ai_value_text, source_page, source_quote, confidence, status, decided_by, decided_at)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $7, $8, $9, $10, $11, $12, $13, now())`,
        [
          kase.id,
          row.id,
          field.key,
          field.label,
          field.unit,
          doc.period,
          numeric,
          text,
          page,
          quote,
          value === null ? 0 : 0.95,
          value === null ? "nenalezeno" : "potvrzeno",
          value === null ? null : DEMO_IDS.martina,
        ],
      );
    }
  }
}
