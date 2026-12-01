type Req = { method: string; headers: Headers; nextUrl: { pathname: string } };

/** CSRF: měnící požadavky na API jen ze stejného původu (Server Actions to Next.js hlídá sám). */
export function crossSiteRejected(request: Req) {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return false;
  if (
    !request.nextUrl.pathname.startsWith("/api/") ||
    request.nextUrl.pathname.startsWith("/api/cron/")
  )
    return false;
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !host) return true;
  try {
    return new URL(origin).host !== host;
  } catch {
    return true;
  }
}
