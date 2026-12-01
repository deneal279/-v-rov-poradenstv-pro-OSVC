import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { crossSiteRejected } from "@/lib/security/csrf";
import { DEMO_SESSION_COOKIE, homeForRole, verifySession, type AppRole } from "@/lib/session-token";

/**
 * Ochrana tras podle role (první vrstva). Druhá vrstva: requireSession/assertSession
 * v každé stránce a Server Action. Třetí vrstva: RLS v databázi.
 */

const RULES: Array<{ prefix: string; roles: AppRole[]; mfa: boolean }> = [
  { prefix: "/firma", roles: ["firma"], mfa: false },
  { prefix: "/poradce", roles: ["poradce"], mfa: true },
  { prefix: "/admin", roles: ["admin"], mfa: true },
  { prefix: "/api/moje-data", roles: ["firma", "poradce", "admin"], mfa: false },
  { prefix: "/api/dokumenty", roles: ["firma", "poradce", "admin"], mfa: false },
  { prefix: "/api/balicek", roles: ["firma", "poradce", "admin"], mfa: false },
  { prefix: "/api/esg", roles: ["firma"], mfa: false },
];

type Identity = { role: AppRole; aal: "aal1" | "aal2" } | null;

async function identify(request: NextRequest, response: NextResponse): Promise<Identity> {
  if (process.env.DEMO_MODE === "true") {
    const payload = verifySession(request.cookies.get(DEMO_SESSION_COOKIE)?.value);
    return payload ? { role: payload.role, aal: payload.aal } : null;
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });
  // getClaims ověří podpis JWT a případně obnoví session (zapíše nové cookies do response).
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as
    { app_metadata?: { app_role?: AppRole }; aal?: string } | undefined;
  if (!claims) return null;
  return {
    role: claims.app_metadata?.app_role ?? "firma",
    aal: claims.aal === "aal2" ? "aal2" : "aal1",
  };
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (crossSiteRejected(request))
    return NextResponse.json({ error: "Požadavek z cizího webu byl odmítnut." }, { status: 403 });
  const rule = RULES.find((r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`));
  const response = NextResponse.next();
  const identity = await identify(request, response);

  if (!rule) return response;

  if (!identity) {
    if (pathname.startsWith("/api/"))
      return NextResponse.json({ error: "Nepřihlášený uživatel" }, { status: 401 });
    const login = new URL("/prihlaseni", request.url);
    login.searchParams.set("next", pathname + search);
    return NextResponse.redirect(login);
  }
  if (!rule.roles.includes(identity.role)) {
    if (pathname.startsWith("/api/"))
      return NextResponse.json({ error: "Přístup odepřen" }, { status: 403 });
    return NextResponse.redirect(new URL(homeForRole(identity.role), request.url));
  }
  if (rule.mfa && identity.aal !== "aal2") {
    // Stránka ověření sama pozná, jestli je potřeba 2FA nastavit, nebo jen zadat kód.
    return NextResponse.redirect(
      new URL(`/prihlaseni/overeni?next=${encodeURIComponent(pathname)}`, request.url),
    );
  }
  return response;
}

export const config = {
  matcher: [
    "/firma/:path*",
    "/poradce/:path*",
    "/admin/:path*",
    "/api/:path*",
    "/api/moje-data/:path*",
    "/api/dokumenty/:path*",
    "/api/dokumenty",
    "/api/balicek/:path*",
    "/api/esg/:path*",
    "/firma",
    "/poradce",
    "/admin",
  ],
};
