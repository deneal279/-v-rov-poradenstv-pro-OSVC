import { NextResponse, type NextRequest } from "next/server";
import { AuthError, assertSession } from "@/server/auth/session";
import { documentDownloadUrl } from "@/server/services/documents";

/** Stažení: ověření přes RLS, audit, přesměrování na podepsaný odkaz s platností 60 s. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await assertSession();
    const { id } = await params;
    if (!/^[0-9a-f-]{36}$/.test(id))
      return NextResponse.json({ error: "Nenalezeno" }, { status: 404 });
    const url = await documentDownloadUrl(
      session,
      id,
      request.nextUrl.searchParams.get("nahled") === "1",
    );
    if (!url) return NextResponse.json({ error: "Nenalezeno" }, { status: 404 });
    return NextResponse.redirect(new URL(url, request.url), {
      headers: { "cache-control": "no-store" },
    });
  } catch (e) {
    if (e instanceof AuthError)
      return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
}
