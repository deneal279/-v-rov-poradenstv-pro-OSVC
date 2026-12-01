import "server-only";
import type { DocType } from "@/lib/documents/types";
import { xlsxToText } from "@/lib/documents/xlsx";
import type { Sql } from "../db";
import { getExtractionModel } from "../extraction";
import type { ModelDocument } from "../extraction/model";
import { runExtraction, type PipelineResult } from "../extraction/pipeline";
import { costUsd } from "../extraction/pricing";
import { FIELDS } from "../extraction/schemas";
import { getStorage } from "../storage";
import { syncChecklist } from "../services/checklist-sync";
import { AI_BUDGET_MESSAGE, aiBudgetOk } from "../security/ai-budget";

type DocRow = {
  id: string;
  case_id: string;
  storage_path: string;
  original_filename: string;
  mime_type: string;
  doc_type: DocType;
  doc_type_source: "ai" | "user";
};

function toModelDocument(doc: DocRow, bytes: Uint8Array): ModelDocument {
  const filename = doc.original_filename;
  if (doc.mime_type === "application/pdf")
    return { kind: "pdf", base64: Buffer.from(bytes).toString("base64"), filename };
  if (doc.mime_type === "image/jpeg" || doc.mime_type === "image/png")
    return {
      kind: "image",
      mediaType: doc.mime_type,
      base64: Buffer.from(bytes).toString("base64"),
      filename,
    };
  if (doc.mime_type === "text/csv") return { kind: "text", text: decodeText(bytes), filename };
  return { kind: "text", text: xlsxToText(bytes).text, filename };
}

export function decodeText(bytes: Uint8Array) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1250").decode(bytes);
  }
}

/** Uloží výsledek vytěžení. Hodnoty začínají jako „návrh“ – do výpočtu jdou až po potvrzení uživatelem. */
async function saveResult(sql: Sql, doc: DocRow, jobId: string, result: PipelineResult) {
  for (const record of result.usage) {
    await sql.query(
      `insert into public.ai_usage (case_id, document_id, job_id, operation, model, input_tokens, output_tokens,
         cache_creation_input_tokens, cache_read_input_tokens, cost_usd, outcome)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        doc.case_id,
        doc.id,
        jobId,
        record.operation,
        record.usage?.model ?? "neznamy",
        record.usage?.inputTokens ?? 0,
        record.usage?.outputTokens ?? 0,
        record.usage?.cacheCreationInputTokens ?? 0,
        record.usage?.cacheReadInputTokens ?? 0,
        record.usage ? costUsd(record.usage) : null,
        record.outcome,
      ],
    );
  }

  await sql.query("delete from public.extracted_values where document_id = $1", [doc.id]);
  const docType = doc.doc_type_source === "user" ? doc.doc_type : result.docType;
  const period = result.status === "ok" ? result.periodLabel : null;
  const values =
    result.status === "ok"
      ? result.values
      : FIELDS[docType].map((f) => ({
          key: f.key,
          label: f.label,
          unit: f.unit,
          value: null,
          page: null,
          quote: null,
          confidence: 0,
        }));

  for (const v of values) {
    const numeric = typeof v.value === "number" ? v.value : null;
    const text = typeof v.value === "string" ? v.value.slice(0, 500) : null;
    await sql.query(
      `insert into public.extracted_values (case_id, document_id, field_key, label, unit, period_label,
         value_numeric, value_text, ai_value_numeric, ai_value_text, source_page, source_quote, confidence, status)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $7, $8, $9, $10, $11, $12)`,
      [
        doc.case_id,
        doc.id,
        v.key,
        v.label,
        v.unit,
        period,
        numeric,
        text,
        v.page,
        v.quote?.slice(0, 500) ?? null,
        Math.max(0, Math.min(1, v.confidence)),
        v.value === null ? "nenalezeno" : "navrh",
      ],
    );
  }

  const status =
    result.status === "manual"
      ? "nelze_precist"
      : FIELDS[docType].length
        ? "ke_kontrole"
        : "zkontrolovano";
  const detail = result.status === "manual" ? result.reason : result.note;
  await sql.query(
    `update public.documents set
       status = $2, status_detail = $3, suspicious_content = $4, period_label = coalesce($5, period_label),
       ai_doc_type = coalesce($6, ai_doc_type), ai_type_confidence = coalesce($7, ai_type_confidence),
       doc_type = case when doc_type_source = 'ai' then $8 else doc_type end
     where id = $1`,
    [
      doc.id,
      status,
      detail,
      result.suspicious,
      period,
      result.aiDocType,
      result.aiTypeConfidence,
      docType,
    ],
  );
  await syncChecklist(sql, doc.case_id);
}

export async function runExtractDocumentJob(
  system: <T>(fn: (sql: Sql) => Promise<T>) => Promise<T>,
  job: { id: string; document_id: string; payload: { userType?: DocType | null } },
) {
  const doc = await system(async (sql) => {
    const [row] = await sql.query<DocRow>(
      `update public.documents set status = 'zpracovava_se', status_detail = null where id = $1
       returning id, case_id, storage_path, original_filename, mime_type, doc_type, doc_type_source`,
      [job.document_id],
    );
    return row;
  });
  if (!doc) return; // dokument mezitím smazán

  // Bez AI (není klíč, nebo je vyčerpaný denní rozpočet případu) → pole k ručnímu vyplnění.
  const withinBudget = await aiBudgetOk(doc.case_id);
  const model = withinBudget ? await getExtractionModel() : null;
  if (!model) {
    const manual: PipelineResult = {
      status: "manual",
      docType: doc.doc_type,
      aiDocType: null,
      aiTypeConfidence: null,
      reason: withinBudget
        ? "Automatické čtení není zapnuté. Zadejte prosím hodnoty ručně."
        : AI_BUDGET_MESSAGE,
      suspicious: false,
      usage: [],
    };
    await system((sql) => saveResult(sql, doc, job.id, manual));
    return;
  }
  const storage = await getStorage();
  const bytes = await storage.get(doc.storage_path);
  const userType = doc.doc_type_source === "user" ? doc.doc_type : (job.payload.userType ?? null);
  const result = await runExtraction(model, toModelDocument(doc, bytes), userType);
  await system((sql) => saveResult(sql, doc, job.id, result));
}
