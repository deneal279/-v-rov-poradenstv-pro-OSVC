import "server-only";
import { createHash } from "node:crypto";
import { randomUUID } from "node:crypto";
import { buildChecklist } from "@/lib/documents/checklist";
import { pdfPageCount, sniffFileType } from "@/lib/documents/sniff";
import { DOC_TYPES, MAX_UPLOAD_BYTES, type DocType } from "@/lib/documents/types";
import { dbClaims, type Session } from "../auth/session";
import { requestMeta } from "../auth/request";
import { getDb, type Sql } from "../db";
import { enqueueExtraction } from "../jobs/queue";
import { getStorage } from "../storage";
import { syncChecklist } from "./checklist-sync";
import { firmState } from "./firm";

export class DocumentError extends Error {}

export type DocumentListItem = {
  id: string;
  original_filename: string;
  mime_type: string;
  size_bytes: number;
  doc_type: DocType;
  doc_type_source: "ai" | "user";
  ai_type_confidence: string | null;
  period_label: string | null;
  status: "nahrano" | "zpracovava_se" | "ke_kontrole" | "zkontrolovano" | "nelze_precist" | "chyba";
  status_detail: string | null;
  suspicious_content: boolean;
  created_at: string;
  values_total: number;
  values_pending: number;
  values_low: number;
};

export type ChecklistItem = {
  id: string;
  code: string;
  doc_type: DocType;
  title: string;
  help: string;
  required: boolean;
  status: "chybi" | "nahrano" | "nepotrebuji";
};

const EDITABLE = ["koncept", "sber_podkladu", "vysledek", "doplneni"];

/** Aktivní případ firmy, do kterého smí nahrávat. */
export async function activeFirmCase(session: Session) {
  const state = await firmState(session);
  if (!state.company || !state.activeCase || !state.organization)
    throw new DocumentError("Nejdřív vyplňte firmu a účel úvěru.");
  if (state.activeCase.consumer_purpose_flag)
    throw new DocumentError("Případ teď posuzuje poradce.");
  return {
    ...state,
    company: state.company,
    activeCase: state.activeCase,
    organization: state.organization,
    editable: EDITABLE.includes(state.activeCase.status),
  };
}

export async function audit(
  sql: Sql,
  session: Session,
  input: {
    action: string;
    entityType: string;
    entityId: string;
    caseId: string;
    organizationId?: string | null;
    metadata?: object;
  },
) {
  const { ip } = await requestMeta();
  await sql.query(
    `insert into public.audit_log (actor_id, actor_role, action, entity_type, entity_id, case_id, organization_id, metadata, ip)
     values ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::inet)`,
    [
      session.userId,
      session.role,
      input.action,
      input.entityType,
      input.entityId,
      input.caseId,
      input.organizationId ?? null,
      JSON.stringify(input.metadata ?? {}),
      ip,
    ],
  );
}

/** Vytvoří / aktualizuje checklist podle typu firmy a účelu (systémově, po ověření přístupu k případu). */
export async function ensureChecklist(session: Session) {
  const { company, activeCase } = await activeFirmCase(session);
  const template = buildChecklist({
    isNaturalPerson: company.is_natural_person,
    taxRegime: company.tax_regime,
    purpose: activeCase.purpose_category,
  });
  const db = await getDb();
  await db.asSystem(async (sql) => {
    for (const [index, item] of template.entries()) {
      await sql.query(
        `insert into public.checklist_items (case_id, code, doc_type, title, help, required, sort_order)
         values ($1, $2, $3, $4, $5, $6, $7)
         on conflict (case_id, code) do update set doc_type = excluded.doc_type, title = excluded.title, help = excluded.help,
           required = excluded.required, sort_order = excluded.sort_order,
           status = case when excluded.required and checklist_items.status = 'nepotrebuji' then 'chybi' else checklist_items.status end`,
        [activeCase.id, item.code, item.docType, item.title, item.help, item.required, index],
      );
    }
    await sql.query(
      `delete from public.checklist_items where case_id = $1 and not (code = any($2::text[]))`,
      [activeCase.id, template.map((t) => t.code)],
    );
    await syncChecklist(sql, activeCase.id);
  });
}

/** Dokumenty a checklist případu – čteno jako uživatel (RLS). */
export async function caseDocuments(session: Session, caseId: string) {
  const db = await getDb();
  return db.asUser(dbClaims(session), async (sql) => {
    const documents = await sql.query<DocumentListItem>(
      `select d.id, d.original_filename, d.mime_type, d.size_bytes::int as size_bytes, d.doc_type, d.doc_type_source, d.ai_type_confidence,
              d.period_label, d.status, d.status_detail, d.suspicious_content, d.created_at,
              count(v.id)::int as values_total,
              count(v.id) filter (where v.status = 'navrh')::int as values_pending,
              count(v.id) filter (where v.status = 'navrh' and v.confidence < 0.8)::int as values_low
         from public.documents d left join public.extracted_values v on v.document_id = d.id
        where d.case_id = $1 group by d.id order by d.created_at desc`,
      [caseId],
    );
    const checklist = await sql.query<ChecklistItem>(
      `select id, code, doc_type, title, help, required, status from public.checklist_items where case_id = $1 order by sort_order`,
      [caseId],
    );
    return { documents, checklist };
  });
}

/** Nahrání: limit velikosti, typ podle obsahu, sha256 (duplicity), privátní úložiště, vložení přes RLS, úloha do fronty. */
export async function uploadDocument(
  session: Session,
  input: { filename: string; bytes: Uint8Array; docType?: DocType | null },
) {
  const { activeCase, organization, editable } = await activeFirmCase(session);
  if (!editable) throw new DocumentError("Případ je předaný poradci – dokumenty teď měnit nejde.");
  if (input.bytes.byteLength === 0) throw new DocumentError("Soubor je prázdný.");
  if (input.bytes.byteLength > MAX_UPLOAD_BYTES)
    throw new DocumentError(
      `Soubor je větší než ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} MB. Zkuste ho zmenšit nebo rozdělit.`,
    );
  const sniffed = sniffFileType(input.bytes);
  if (!sniffed.ok) throw new DocumentError(sniffed.reason);
  const docType = input.docType && DOC_TYPES.includes(input.docType) ? input.docType : null;
  const sha256 = createHash("sha256").update(input.bytes).digest("hex");
  const filename = input.filename.replace(/[\u0000-\u001f/\\]/g, "_").slice(0, 200) || "dokument";

  const db = await getDb();
  const duplicate = await db.asUser(dbClaims(session), (sql) =>
    sql.query("select 1 from public.documents where case_id = $1 and sha256 = $2", [
      activeCase.id,
      sha256,
    ]),
  );
  if (duplicate.length) throw new DocumentError("Tenhle soubor už jste nahráli.");

  const storage = await getStorage();
  const storagePath = `${organization.id}/${activeCase.id}/${randomUUID()}`;
  await storage.put(storagePath, input.bytes, sniffed.mime);
  try {
    const id = await db.asUser(dbClaims(session), async (sql) => {
      const [row] = await sql.query<{ id: string }>(
        `insert into public.documents (case_id, organization_id, uploaded_by, doc_type, doc_type_source, storage_path,
           original_filename, mime_type, size_bytes, sha256)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) returning id`,
        [
          activeCase.id,
          organization.id,
          session.userId,
          docType ?? "ostatni",
          docType ? "user" : "ai",
          storagePath,
          filename,
          sniffed.mime,
          input.bytes.byteLength,
          sha256,
        ],
      );
      return row.id;
    });
    await db.asSystem(async (sql) => {
      if (sniffed.mime === "application/pdf")
        await sql.query("update public.documents set page_count = $2 where id = $1", [
          id,
          pdfPageCount(input.bytes),
        ]);
      await enqueueExtraction(sql, { caseId: activeCase.id, documentId: id, userType: docType });
      await sql.query(
        "insert into public.funnel_events (event, case_id) values ('documents_uploaded', $1) on conflict do nothing",
        [activeCase.id],
      );
      await syncChecklist(sql, activeCase.id);
    });
    return { id };
  } catch (error) {
    await storage.remove([storagePath]).catch(() => undefined);
    throw error;
  }
}

/** Uživatel změní typ → staré hodnoty pryč, nové vytěžení podle zvoleného typu. */
export async function changeDocumentType(session: Session, documentId: string, docType: DocType) {
  if (!DOC_TYPES.includes(docType)) throw new DocumentError("Neznámý typ dokumentu.");
  const db = await getDb();
  const [row] = await db.asUser(dbClaims(session), (sql) =>
    sql.query<{ id: string; case_id: string }>(
      "update public.documents set doc_type = $2, doc_type_source = 'user' where id = $1 returning id, case_id",
      [documentId, docType],
    ),
  );
  if (!row) throw new DocumentError("Dokument nejde změnit.");
  await db.asSystem(async (sql) => {
    await sql.query("delete from public.extracted_values where document_id = $1", [documentId]);
    await sql.query(
      "update public.documents set status = 'nahrano', status_detail = null, period_label = null where id = $1",
      [documentId],
    );
    await enqueueExtraction(sql, { caseId: row.case_id, documentId, userType: docType });
    await syncChecklist(sql, row.case_id);
  });
}

/** Smazání: přes RLS (jen firma, jen do předání), pak soubor z úložiště. Audit zapisuje trigger. */
export async function deleteDocument(session: Session, documentId: string) {
  const db = await getDb();
  const [row] = await db.asUser(dbClaims(session), (sql) =>
    sql.query<{ storage_path: string; case_id: string }>(
      "delete from public.documents where id = $1 returning storage_path, case_id",
      [documentId],
    ),
  );
  if (!row) throw new DocumentError("Dokument nejde smazat.");
  await (await getStorage()).remove([row.storage_path]);
  await db.asSystem((sql) => syncChecklist(sql, row.case_id));
}

export type ReviewValue = {
  id: string;
  field_key: string;
  label: string;
  unit: string;
  value_numeric: string | null;
  value_text: string | null;
  ai_value_numeric: string | null;
  ai_value_text: string | null;
  source_page: number | null;
  source_quote: string | null;
  confidence: string | null;
  status: "navrh" | "potvrzeno" | "opraveno" | "nenalezeno";
};

/** Detail ke kontrole: dokument + hodnoty (RLS) + krátkodobý podepsaný odkaz (audit). */
export async function documentForReview(session: Session, documentId: string) {
  const db = await getDb();
  const data = await db.asUser(dbClaims(session), async (sql) => {
    const [doc] = await sql.query<
      DocumentListItem & {
        case_id: string;
        organization_id: string;
        storage_path: string;
        page_count: number | null;
        ai_doc_type: DocType | null;
      }
    >(
      `select id, case_id, organization_id, storage_path, original_filename, mime_type, size_bytes::int as size_bytes, doc_type, doc_type_source,
              ai_doc_type, ai_type_confidence, period_label, status, status_detail, suspicious_content, page_count, created_at
         from public.documents where id = $1`,
      [documentId],
    );
    if (!doc) return null;
    const values = await sql.query<ReviewValue>(
      `select id, field_key, label, unit, value_numeric, value_text, ai_value_numeric, ai_value_text, source_page, source_quote, confidence, status
         from public.extracted_values where document_id = $1 order by created_at, field_key`,
      [documentId],
    );
    return { doc, values };
  });
  if (!data) return null;
  const storage = await getStorage();
  const previewUrl = await storage.signedUrl(data.doc.storage_path);
  let previewText: string | null = null;
  if (data.doc.mime_type === "text/csv" || data.doc.mime_type.includes("spreadsheet")) {
    const bytes = await storage.get(data.doc.storage_path);
    const { decodeText } = await import("../jobs/extract-document");
    const { xlsxToText } = await import("@/lib/documents/xlsx");
    previewText = data.doc.mime_type === "text/csv" ? decodeText(bytes) : xlsxToText(bytes).text;
  }
  await db.asSystem((sql) =>
    audit(sql, session, {
      action: "document.view",
      entityType: "documents",
      entityId: documentId,
      caseId: data.doc.case_id,
      organizationId: data.doc.organization_id,
    }),
  );
  const { storage_path: _path, ...doc } = data.doc;
  void _path;
  return { doc, values: data.values, previewUrl, previewText };
}

/** Podepsaný odkaz ke stažení (audit). */
export async function documentDownloadUrl(session: Session, documentId: string, inline = false) {
  const db = await getDb();
  const [doc] = await db.asUser(dbClaims(session), (sql) =>
    sql.query<{
      storage_path: string;
      original_filename: string;
      case_id: string;
      organization_id: string;
    }>(
      "select storage_path, original_filename, case_id, organization_id from public.documents where id = $1",
      [documentId],
    ),
  );
  if (!doc) return null;
  await db.asSystem((sql) =>
    audit(sql, session, {
      action: inline ? "document.view" : "document.download",
      entityType: "documents",
      entityId: documentId,
      caseId: doc.case_id,
      organizationId: doc.organization_id,
    }),
  );
  return (await getStorage()).signedUrl(
    doc.storage_path,
    inline ? undefined : { download: doc.original_filename },
  );
}

/**
 * Potvrzení / oprava hodnoty uživatelem (RLS). Bez toho se hodnota do výpočtu nepoužije.
 * Oprava: trigger v DB nastaví stav „opraveno“ a uloží kdo a kdy; původní hodnota AI zůstává.
 */
export async function decideValue(
  session: Session,
  input: { valueId: string } & (
    { action: "confirm" } | { action: "correct"; numeric?: number | null; text?: string | null }
  ),
) {
  const db = await getDb();
  const [row] = await db.asUser(dbClaims(session), (sql) =>
    input.action === "confirm"
      ? sql.query<{ document_id: string }>(
          "update public.extracted_values set status = 'potvrzeno' where id = $1 and status = 'navrh' returning document_id",
          [input.valueId],
        )
      : sql.query<{ document_id: string }>(
          `update public.extracted_values set status = 'potvrzeno', value_numeric = $2, value_text = $3
            where id = $1 returning document_id`,
          [input.valueId, input.numeric ?? null, input.text?.slice(0, 500) ?? null],
        ),
  );
  if (!row) throw new DocumentError("Hodnotu nejde změnit.");
  return row.document_id;
}

/** Potvrdí najednou všechny návrhy s vysokou jistotou – výslovná akce uživatele. */
export async function confirmHighConfidence(session: Session, documentId: string) {
  const db = await getDb();
  const rows = await db.asUser(dbClaims(session), (sql) =>
    sql.query(
      "update public.extracted_values set status = 'potvrzeno' where document_id = $1 and status = 'navrh' and confidence >= 0.8 returning id",
      [documentId],
    ),
  );
  return rows.length;
}

/** Kontrola hotová: jen když nezbývá žádný nepotvrzený návrh. */
export async function finishReview(session: Session, documentId: string) {
  const db = await getDb();
  const [state] = await db.asUser(dbClaims(session), (sql) =>
    sql.query<{ pending: number; case_id: string }>(
      `select d.case_id, (select count(*) from public.extracted_values v where v.document_id = d.id and v.status = 'navrh')::int as pending
         from public.documents d where d.id = $1 and private.case_editable_by_firm(d.case_id)`,
      [documentId],
    ),
  );
  if (!state) throw new DocumentError("Dokument nejde změnit.");
  if (state.pending > 0)
    throw new DocumentError(`Zbývá potvrdit nebo opravit ${state.pending} hodnot.`);
  await db.asSystem((sql) =>
    sql.query(
      "update public.documents set status = 'zkontrolovano' where id = $1 and status in ('ke_kontrole', 'nelze_precist')",
      [documentId],
    ),
  );
}

export async function setChecklistItem(session: Session, itemId: string, notNeeded: boolean) {
  const db = await getDb();
  const [row] = await db.asUser(dbClaims(session), (sql) =>
    sql.query<{ case_id: string }>(
      "update public.checklist_items set status = $2 where id = $1 returning case_id",
      [itemId, notNeeded ? "nepotrebuji" : "chybi"],
    ),
  );
  if (!row) throw new DocumentError("Tuto položku nejde označit.");
  await db.asSystem((sql) => syncChecklist(sql, row.case_id));
}
