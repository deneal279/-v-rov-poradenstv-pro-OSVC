import "server-only";

/**
 * Demo režim: smyšlená data, databáze PGlite v paměti serveru, pošta v /demo/posta.
 * Zapíná se DEMO_MODE=true. Bez něj se vyžaduje skutečný Supabase + DATABASE_URL.
 */
export const isDemo = process.env.DEMO_MODE === "true";

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Chybí proměnná prostředí ${name} [DOPLNIT]`);
  return value;
}

export const appUrl = (
  process.env.APP_URL ??
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : undefined) ??
  "http://localhost:3000"
).replace(/\/$/, "");
