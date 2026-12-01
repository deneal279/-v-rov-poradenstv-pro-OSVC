/**
 * Bezpečnostní HTTP hlavičky pro celou aplikaci (next.config.ts → headers()).
 * CSP: Next.js vkládá inline skripty (RSC data), proto script-src zatím potřebuje 'unsafe-inline'.
 * Přechod na nonce vyžaduje dynamické vykreslení všech stránek – viz docs/security-review.md (SEC-20).
 */
export function securityHeaders(env: {
  dev: boolean;
  supabaseUrl?: string;
  plausibleSrc?: string;
}) {
  const origin = (u?: string) => {
    try {
      return u ? new URL(u).origin : null;
    } catch {
      return null;
    }
  };
  const supabase = origin(env.supabaseUrl);
  const plausible = origin(env.plausibleSrc) ?? "https://plausible.io";
  const list = (...xs: Array<string | null | false>) => xs.filter(Boolean).join(" ");
  const csp = [
    `default-src 'self'`,
    `script-src ${list("'self'", "'unsafe-inline'", env.dev && "'unsafe-eval'", plausible)}`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob:`,
    `font-src 'self'`,
    `connect-src ${list("'self'", supabase, supabase && supabase.replace(/^https/, "wss"), plausible, env.dev && "ws:")}`,
    // Náhled PDF v rámu: v demu z vlastní domény, v produkci podepsaný odkaz Supabase Storage.
    `frame-src ${list("'self'", supabase)}`,
    `worker-src 'self' blob:`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `frame-ancestors 'self'`,
    ...(env.dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
  return [
    { key: "Content-Security-Policy", value: csp },
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
    { key: "X-Frame-Options", value: "SAMEORIGIN" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    // Fotoaparát pro „Vyfotit dokument“ používá <input capture> – oprávnění kamery není potřeba.
    {
      key: "Permissions-Policy",
      value:
        "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=(), interest-cohort=()",
    },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    { key: "X-DNS-Prefetch-Control", value: "off" },
  ];
}
