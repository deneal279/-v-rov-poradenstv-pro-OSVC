import { z } from "zod";

/**
 * Proměnné prostředí serveru – kontrola při startu (instrumentation.ts).
 * Prostředí: development (lokálně, demo), staging (náhledy a testování, vlastní Supabase projekt),
 * production (jen z hlavní větve, vlastní Supabase projekt). Hodnoty se nikdy nevypisují.
 */
export const APP_ENVS = ["development", "staging", "production"] as const;

const optionalUrl = z.string().url().optional().or(z.literal(""));

const base = z.object({
  APP_ENV: z.enum(APP_ENVS).default("development"),
  DEMO_MODE: z.enum(["true", "false"]).optional(),
  /** V demu volat pro neukázková IČO skutečný ARES (veřejný registr). */
  DEMO_LIVE_ARES: z.enum(["true", "false"]).optional(),
  MAX_UPLOAD_MB: z.coerce.number().min(1).max(50).optional(),
  ANTHROPIC_API_KEY: z.string().min(20).optional().or(z.literal("")),
  SENTRY_DSN: optionalUrl,
  ALERT_EMAIL: z.string().email().optional().or(z.literal("")),
  RATE_LIMIT_FACTOR: z.coerce.number().min(1).optional(),
});

const real = base.extend({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
  DATABASE_URL: z.string().startsWith("postgres"),
  APP_URL: z.string().url(),
  CRON_SECRET: z.string().min(24),
  /** Pojistka proti záměně prostředí: ref Supabase projektu, ke kterému toto prostředí patří. */
  SUPABASE_PROJECT_REF: z.string().min(6),
});

export type EnvProblem = string;

export function checkServerEnv(env: Record<string, string | undefined>): EnvProblem[] {
  const problems: EnvProblem[] = [];
  const demo = env.DEMO_MODE === "true";
  const isProdBuild = env.NODE_ENV === "production";
  const schema = demo ? base : real;
  const parsed = schema.safeParse(env);
  if (!parsed.success)
    for (const i of parsed.error.issues) problems.push(`${i.path.join(".")}: ${i.message}`);
  if (demo && isProdBuild && (env.DEMO_SESSION_SECRET ?? "").length < 32)
    problems.push("DEMO_SESSION_SECRET: v produkčním běhu dema povinné, aspoň 32 znaků");
  if (demo && env.APP_ENV === "production" && env.DEMO_ALLOW_IN_PRODUCTION !== "true")
    problems.push(
      "DEMO_MODE: v produkčním prostředí je demo zakázané (smyšlená data, veřejné účty)",
    );
  if (!demo && parsed.success) {
    const data = parsed.data as z.infer<typeof real>;
    if (!data.NEXT_PUBLIC_SUPABASE_URL.includes(data.SUPABASE_PROJECT_REF))
      problems.push(
        "NEXT_PUBLIC_SUPABASE_URL: nepatří k SUPABASE_PROJECT_REF tohoto prostředí (záměna staging/produkce?)",
      );
    if (data.APP_ENV === "production" && env.RATE_LIMIT_FACTOR && env.RATE_LIMIT_FACTOR !== "1")
      problems.push("RATE_LIMIT_FACTOR: v produkci musí být 1");
    if (data.APP_ENV === "production" && env.TOTP_REPLAY_PROTECTION === "off")
      problems.push("TOTP_REPLAY_PROTECTION: v produkci nesmí být vypnuté");
  }
  return problems;
}

export function assertServerEnv(env: Record<string, string | undefined>) {
  const problems = checkServerEnv(env);
  if (problems.length) throw new Error(`Chybná konfigurace prostředí:\n- ${problems.join("\n- ")}`);
}
