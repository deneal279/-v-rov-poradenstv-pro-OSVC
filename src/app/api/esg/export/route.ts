import { NextResponse, type NextRequest } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { esgCsv } from "@/lib/esg/questions";
import { AuthError, assertSession } from "@/server/auth/session";
import { EsgDocument } from "@/server/package/document";
import { registerPdfFonts } from "@/server/package/fonts";
import { activeFirmCase } from "@/server/services/documents";
import { readEsg } from "@/server/services/package";
import { allow, TOO_MANY } from "@/server/security/limits";

/** Export ESG dotazníku (CSV pro Excel nebo PDF). */
export async function GET(request: NextRequest) {
  try {
    const session = await assertSession(["firma"]);
    if (!(await allow("export_user", session.userId)))
      return NextResponse.json({ error: TOO_MANY }, { status: 429 });
    const state = await activeFirmCase(session).catch(() => null);
    if (!state) return NextResponse.json({ error: "Nenalezeno" }, { status: 404 });
    const esg = await readEsg(session, state.activeCase.id);
    if (!esg) return NextResponse.json({ error: "Dotazník zatím neexistuje" }, { status: 404 });
    const base = `esg-dotaznik-${state.company.ico}`;
    if (request.nextUrl.searchParams.get("format") === "pdf") {
      registerPdfFonts();
      const pdf = await renderToBuffer(
        EsgDocument({
          company: state.company.name,
          answers: esg.answers,
          generatedAt: new Date().toISOString(),
        }),
      );
      return new NextResponse(new Uint8Array(pdf), {
        headers: {
          "content-type": "application/pdf",
          "content-disposition": `attachment; filename="${base}.pdf"`,
          "cache-control": "no-store",
        },
      });
    }
    return new NextResponse(esgCsv(esg.answers), {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="${base}.csv"`,
        "cache-control": "no-store",
      },
    });
  } catch (e) {
    if (e instanceof AuthError)
      return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
}
