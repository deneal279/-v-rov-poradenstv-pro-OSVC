import { NextResponse, after, type NextRequest } from "next/server";
import { DOC_TYPES, MAX_UPLOAD_BYTES, type DocType } from "@/lib/documents/types";
import { AuthError, assertSession } from "@/server/auth/session";
import { processJobs } from "@/server/jobs/queue";
import { DocumentError, uploadDocument } from "@/server/services/documents";
import { rateLimit } from "@/server/registries/deps";

/** Nahrání jednoho dokumentu (multipart). Typ souboru se ověřuje podle obsahu, ne podle přípony. */
export async function POST(request: NextRequest) {
  try {
    const session = await assertSession(["firma"]);
    const length = Number(request.headers.get("content-length") ?? 0);
    if (length > MAX_UPLOAD_BYTES + 64 * 1024)
      return error(413, `Soubor je větší než ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} MB.`);
    if (!(await rateLimit(`upload:${session.userId}`, 60, "1 hour")))
      return error(429, "Nahráli jste hodně souborů najednou. Zkuste to prosím za chvíli.");

    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) return error(400, "Chybí soubor.");
    const rawType = form?.get("docType");
    const docType =
      typeof rawType === "string" && (DOC_TYPES as readonly string[]).includes(rawType)
        ? (rawType as DocType)
        : null;

    const result = await uploadDocument(session, {
      filename: file.name,
      bytes: new Uint8Array(await file.arrayBuffer()),
      docType,
    });
    // Vytěžení na pozadí – odpověď neblokuje. Záloha: cron /api/cron/zpracuj-ulohy.
    after(() =>
      processJobs({ limit: 3 }).catch((e) =>
        console.error("[jobs]", e instanceof Error ? e.message : e),
      ),
    );
    return NextResponse.json({ ok: true, id: result.id }, { status: 201 });
  } catch (e) {
    if (e instanceof AuthError) return error(e.status, e.message);
    if (e instanceof DocumentError) return error(422, e.message);
    console.error("[upload]", e instanceof Error ? e.message : e);
    return error(500, "Nahrání se nepovedlo. Zkuste to prosím znovu.");
  }
}

function error(status: number, message: string) {
  return NextResponse.json({ ok: false, error: message }, { status });
}
