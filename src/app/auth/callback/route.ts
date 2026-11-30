import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/session-token";
import { isDemo } from "@/server/config";
import { afterSignIn } from "@/server/auth/service";
import { getSession, mfaPath } from "@/server/auth/session";
import { supabaseServer } from "@/server/auth/supabase";
import { nextFirmStep } from "@/server/services/firm";

/** PRODUKCE: návrat z magic linku Supabase (PKCE code → session). */
export async function GET(request: NextRequest) {
  if (isDemo) return NextResponse.redirect(new URL("/prihlaseni", request.url));
  const code = request.nextUrl.searchParams.get("code");
  const next = safeNext(request.nextUrl.searchParams.get("next"), "/firma");
  if (!code) return NextResponse.redirect(new URL("/prihlaseni?chyba=odkaz", request.url));
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user)
    return NextResponse.redirect(new URL("/prihlaseni?chyba=odkaz", request.url));
  await afterSignIn(data.user.id, data.user.email ?? "");
  const session = await getSession();
  if (!session) return NextResponse.redirect(new URL("/prihlaseni", request.url));
  if (session.role !== "firma")
    return NextResponse.redirect(new URL(mfaPath(session), request.url));
  const target = next.startsWith("/firma/pruvodce") ? await nextFirmStep(session) : next;
  return NextResponse.redirect(new URL(target, request.url));
}
