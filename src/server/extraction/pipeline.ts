import type { DocType } from "@/lib/documents/types";
import { detectInjection } from "./injection";
import type { ExtractionModel, ModelCall, ModelDocument } from "./model";
import type { Usage } from "./pricing";
import { FIELDS, validateExtraction, type Extraction } from "./schemas";

export type UsageRecord = {
  operation: "classify" | "extract";
  usage: Usage | null;
  outcome: ModelCall<unknown>["outcome"];
};

export type PipelineResult =
  | {
      status: "ok";
      docType: DocType;
      aiDocType: DocType | null;
      aiTypeConfidence: number | null;
      periodLabel: string | null;
      values: Array<{
        key: string;
        label: string;
        unit: string;
        value: number | string | null;
        page: number | null;
        quote: string | null;
        confidence: number;
      }>;
      suspicious: boolean;
      note: string | null;
      usage: UsageRecord[];
    }
  | {
      status: "manual";
      docType: DocType;
      aiDocType: DocType | null;
      aiTypeConfidence: number | null;
      reason: string;
      suspicious: boolean;
      usage: UsageRecord[];
    };

/** Nízká jistota → žluté zvýraznění v UI. */
export const LOW_CONFIDENCE = 0.8;

/**
 * Vytěžení jednoho dokumentu:
 * 1. typ – od uživatele, jinak klasifikace modelem,
 * 2. vytěžení podle schématu typu, validace Zodem, při chybě JEDEN opakovaný pokus, pak ruční zadání,
 * 3. podezřelý obsah (heuristika i model) → příznak; citace, které v textovém dokumentu nejsou, → nízká jistota.
 */
export async function runExtraction(
  model: ExtractionModel,
  doc: ModelDocument,
  userType: DocType | null,
): Promise<PipelineResult> {
  const usage: UsageRecord[] = [];
  let suspicious = doc.kind === "text" ? detectInjection(doc.text).length > 0 : false;

  let docType: DocType = userType ?? "ostatni";
  let aiDocType: DocType | null = null;
  let aiTypeConfidence: number | null = null;
  let periodLabel: string | null = null;

  if (!userType) {
    const classification = await model.classify(doc);
    usage.push({
      operation: "classify",
      usage: classification.usage,
      outcome: classification.outcome,
    });
    if (classification.outcome !== "ok") {
      return {
        status: "manual",
        docType,
        aiDocType,
        aiTypeConfidence,
        reason: "Typ dokumentu se nepodařilo určit.",
        suspicious,
        usage,
      };
    }
    aiDocType = classification.data.document_type;
    aiTypeConfidence = classification.data.confidence;
    periodLabel = classification.data.period_label;
    docType = aiDocType;
    suspicious ||= classification.data.suspicious_instructions_found;
  }

  if (FIELDS[docType].length === 0) {
    return {
      status: "ok",
      docType,
      aiDocType,
      aiTypeConfidence,
      periodLabel,
      values: [],
      suspicious,
      note: null,
      usage,
    };
  }

  let extraction: Extraction | null = null;
  let note: string | null = null;
  let lastError = "";
  for (const attempt of [1, 2]) {
    const call = await model.extract(doc, docType, attempt);
    usage.push({ operation: "extract", usage: call.usage, outcome: call.outcome });
    if (call.outcome === "refusal") {
      lastError = "Model dokument odmítl zpracovat.";
      break;
    }
    if (call.outcome !== "ok") {
      lastError = call.error;
      continue;
    }
    const validated = validateExtraction(docType, call.data);
    if (validated.ok) {
      extraction = validated.data;
      note = call.note ?? null;
      break;
    }
    usage[usage.length - 1].outcome = "invalid_output";
    lastError = validated.error;
  }

  if (!extraction) {
    return {
      status: "manual",
      docType,
      aiDocType,
      aiTypeConfidence,
      reason: `Automatické čtení se nepovedlo (${lastError}). Zadejte prosím hodnoty ručně.`,
      suspicious,
      usage,
    };
  }
  if (extraction.unreadable) {
    return {
      status: "manual",
      docType,
      aiDocType,
      aiTypeConfidence,
      reason: "Dokument nejde přečíst. Zkuste lepší sken, nebo zadejte hodnoty ručně.",
      suspicious: suspicious || extraction.suspicious_instructions_found,
      usage,
    };
  }
  suspicious ||= extraction.suspicious_instructions_found;

  const haystack = doc.kind === "text" ? doc.text.replace(/\s+/g, " ").toLowerCase() : null;
  const values = FIELDS[docType].map((field) => {
    const v = extraction!.fields[field.key];
    let confidence = v.value === null ? 0 : v.confidence;
    // U textových dokumentů ověříme, že citace v dokumentu opravdu je.
    if (
      haystack &&
      v.value !== null &&
      v.quote &&
      !haystack.includes(v.quote.replace(/\s+/g, " ").toLowerCase().slice(0, 60))
    ) {
      confidence = Math.min(confidence, 0.5);
    }
    // Citace, která sama vypadá jako pokyn, je podezřelá.
    if (v.quote && detectInjection(v.quote).length) {
      suspicious = true;
      confidence = Math.min(confidence, 0.3);
    }
    return {
      key: field.key,
      label: field.label,
      unit: field.unit,
      value: v.value,
      page: v.page,
      quote: v.quote,
      confidence,
    };
  });

  return {
    status: "ok",
    docType,
    aiDocType,
    aiTypeConfidence,
    periodLabel: extraction.period_label ?? periodLabel,
    values,
    suspicious,
    note,
    usage,
  };
}
