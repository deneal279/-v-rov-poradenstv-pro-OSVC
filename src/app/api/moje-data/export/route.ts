import { NextResponse } from "next/server";
import { AuthError, assertSession } from "@/server/auth/session";
import { buildDataExport } from "@/server/services/my-data";
import { allow, TOO_MANY } from "@/server/security/limits";

/** Export všech dat přihlášeného uživatele (ZIP). Kontrola oprávnění na serveru + RLS při čtení. */
export async function GET() {
  try {
    const session = await assertSession();
    if (!(await allow("export_user", session.userId)))
      return NextResponse.json({ error: TOO_MANY }, { status: 429 });
    const { zip, filename } = await buildDataExport(session);
    return new NextResponse(Buffer.from(zip), {
      headers: {
        "content-type": "application/zip",
        "content-disposition": `attachment; filename="${filename}"`,
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    if (error instanceof AuthError)
      return NextResponse.json({ error: error.message }, { status: error.status });
    throw error;
  }
}
