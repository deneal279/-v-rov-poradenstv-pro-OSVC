import { NextResponse, type NextRequest } from "next/server";
import { homeForRole, safeNext } from "@/lib/session-token";
import { isDemo } from "@/server/config";
import { completeDemoMagicLink } from "@/server/auth/service";
import { getSession, mfaPath } from "@/server/auth/session";
import { nextFirmStep } from "@/server/services/firm";

/** DEMO: otevření přihlašovacího odkazu z e-mailu. Na produkci /auth/callback (Supabase). */
export async function GET(request: NextRequest) {
  if (!isDemo) return NextResponse.json({ error: "Nenalezeno" }, { status: 404 });
  const token = request.nextUrl.searchParams.get("token") ?? "";
  const result = await completeDemoMagicLink(token);
  if (!result) return NextResponse.redirect(new URL("/prihlaseni?chyba=odkaz", request.url));
  const session = await getSession();
  if (!session) return NextResponse.redirect(new URL("/prihlaseni", request.url));
  if (session.role !== "firma")
    return NextResponse.redirect(new URL(mfaPath(session), request.url));
  const target = result.next.startsWith("/firma/pruvodce")
    ? await nextFirmStep(session)
    : safeNext(result.next, homeForRole(session.role));
  return NextResponse.redirect(new URL(target, request.url));
}
