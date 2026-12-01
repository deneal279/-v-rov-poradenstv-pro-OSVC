import "server-only";
import { dbClaims, type Session } from "../auth/session";
import { getDb } from "../db";
import { sendEmail } from "../email";
import { rateLimit } from "../registries/deps";
import { captureMessage } from "./sentry";

export type ServiceSource = "ares" | "ares_vr" | "isir" | "dph" | "ai" | "email";
export const SOURCE_LABELS: Record<ServiceSource, string> = {
  ares: "ARES",
  ares_vr: "ARES – veřejný rejstřík",
  isir: "Insolvenční rejstřík",
  dph: "Registr plátců DPH",
  ai: "Claude API (AI)",
  email: "E-mail",
};

/** Výsledek volání externí služby (jen výsledek a doba). Chyba zápisu nic nezastaví. */
export async function recordService(
  source: ServiceSource,
  outcome: "ok" | "error",
  reason: string | null,
  durationMs: number | null,
) {
  try {
    const db = await getDb();
    await db.asSystem((sql) =>
      sql.query(
        "insert into public.service_events (source, outcome, reason, duration_ms) values ($1, $2, $3, $4)",
        [source, outcome, reason?.slice(0, 60) ?? null, durationMs],
      ),
    );
  } catch {
    /* nic */
  }
}

/** Pravidlo upozornění: aspoň 3 chyby a aspoň polovina volání za 15 minut. [DOPLNIT prahy podle provozu] */
export const ALERT_RULE = { windowMinutes: 15, minErrors: 3, minErrorRatio: 0.5 };

export function shouldAlert(ok: number, errors: number) {
  return (
    errors >= ALERT_RULE.minErrors && errors / Math.max(1, ok + errors) >= ALERT_RULE.minErrorRatio
  );
}

/** Kontrola výpadků (volá cron). Upozornění e-mailem (ALERT_EMAIL) a do Sentry, nejvýš 1× za hodinu na službu. */
export async function checkServiceAlerts() {
  const db = await getDb();
  const rows = await db.asSystem((sql) =>
    sql.query<{ source: ServiceSource; ok: number; errors: number }>(
      `select source, count(*) filter (where outcome = 'ok')::int as ok, count(*) filter (where outcome = 'error')::int as errors
         from public.service_events where created_at > now() - make_interval(mins => $1) group by source
       union all
       select 'ai', count(*) filter (where outcome = 'ok')::int, count(*) filter (where outcome in ('error', 'refusal'))::int
         from public.ai_usage where created_at > now() - make_interval(mins => $1)`,
      [ALERT_RULE.windowMinutes],
    ),
  );
  const alerts: string[] = [];
  for (const r of rows) {
    if (!shouldAlert(r.ok, r.errors)) continue;
    if (!(await rateLimit(`alert:${r.source}`, 1, "1 hour"))) continue;
    const text = `Výpadek: ${SOURCE_LABELS[r.source]} – ${r.errors} chyb z ${r.ok + r.errors} volání za ${ALERT_RULE.windowMinutes} min.`;
    alerts.push(text);
    await captureMessage(text, "error", { source: r.source });
    if (process.env.ALERT_EMAIL)
      await sendEmail({
        to: process.env.ALERT_EMAIL,
        subject: `[Úvěrová připravenost] ${text}`,
        body: `${text}\n\nPřehled: /admin/provoz`,
      }).catch(() => undefined);
  }
  return alerts;
}

/** Přehled služeb za 24 h pro admina (RLS: jen admin). */
export async function serviceHealth(session: Session) {
  const db = await getDb();
  return db.asUser(dbClaims(session), (sql) =>
    sql.query<{
      source: ServiceSource;
      ok: number;
      errors: number;
      avg_ms: number | null;
      last_error: string | null;
      last_error_at: string | null;
    }>(
      `select source,
              count(*) filter (where outcome = 'ok')::int as ok,
              count(*) filter (where outcome = 'error')::int as errors,
              round(avg(duration_ms))::int as avg_ms,
              (array_agg(reason order by created_at desc) filter (where outcome = 'error'))[1] as last_error,
              max(created_at) filter (where outcome = 'error') as last_error_at
         from public.service_events where created_at > now() - interval '24 hours' group by source order by source`,
    ),
  );
}
