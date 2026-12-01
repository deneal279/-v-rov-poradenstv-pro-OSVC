"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { DOC_TYPES } from "@/lib/documents/types";
import { requireSession } from "@/server/auth/session";
import {
  DocumentError,
  changeDocumentType,
  confirmHighConfidence,
  decideValue,
  deleteDocument,
  finishReview,
  setChecklistItem,
} from "@/server/services/documents";
import { processJobs } from "@/server/jobs/queue";
import { after } from "next/server";
import { allow, TOO_MANY } from "@/server/security/limits";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

const uuid = z.string().uuid();

async function run(fn: () => Promise<string | void>): Promise<ActionResult> {
  try {
    const message = await fn();
    revalidatePath("/firma/pruvodce/dokumenty", "layout");
    return { ok: true, ...(message ? { message } : {}) };
  } catch (error) {
    if (error instanceof DocumentError) return { ok: false, error: error.message };
    if (error instanceof z.ZodError) return { ok: false, error: "Neplatný vstup." };
    throw error;
  }
}

export async function changeDocTypeAction(documentId: string, docType: string) {
  const session = await requireSession({ roles: ["firma"] });
  return run(async () => {
    if (!(await allow("doc_retype_user", session.userId))) throw new DocumentError(TOO_MANY);
    await changeDocumentType(session, uuid.parse(documentId), z.enum(DOC_TYPES).parse(docType));
    after(() => processJobs({ limit: 2 }).catch(() => undefined));
    return "Typ změněn, dokument čteme znovu.";
  });
}

export async function deleteDocumentAction(documentId: string) {
  const session = await requireSession({ roles: ["firma"] });
  return run(async () => {
    await deleteDocument(session, uuid.parse(documentId));
    return "Dokument smazán.";
  });
}

const decideSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("confirm"), valueId: uuid }),
  z.object({
    action: z.literal("correct"),
    valueId: uuid,
    numeric: z.number().finite().min(-1e12).max(1e12).nullable().optional(),
    text: z.string().trim().max(500).nullable().optional(),
  }),
]);

export async function decideValueAction(input: z.input<typeof decideSchema>) {
  const session = await requireSession({ roles: ["firma"] });
  return run(async () => {
    await decideValue(session, decideSchema.parse(input));
  });
}

export async function confirmHighConfidenceAction(documentId: string) {
  const session = await requireSession({ roles: ["firma"] });
  return run(async () => {
    const count = await confirmHighConfidence(session, uuid.parse(documentId));
    return count ? `Potvrzeno ${count} hodnot.` : "Nebylo co potvrdit.";
  });
}

export async function finishReviewAction(documentId: string) {
  const session = await requireSession({ roles: ["firma"] });
  return run(async () => {
    await finishReview(session, uuid.parse(documentId));
    return "Dokument je zkontrolovaný.";
  });
}

export async function setChecklistItemAction(itemId: string, notNeeded: boolean) {
  const session = await requireSession({ roles: ["firma"] });
  return run(async () => {
    await setChecklistItem(session, uuid.parse(itemId), notNeeded);
  });
}
