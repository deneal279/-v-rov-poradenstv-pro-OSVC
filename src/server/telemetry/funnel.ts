import "server-only";
import type { FunnelEvent } from "@/lib/funnel";
import { dbClaims, type Session } from "../auth/session";
import { getDb } from "../db";

/**
 * Zápis kroku trychtýře. Cookieless a bez osobních údajů: jen název kroku, čas a u kroků
 * s případem jeho ID (kvůli odstranění duplicit). Chyba nikdy nezastaví hlavní akci.
 */
export async function recordFunnel(event: FunnelEvent, caseId: string | null = null) {
  try {
    const db = await getDb();
    await db.asSystem((sql) =>
      sql.query(
        "insert into public.funnel_events (event, case_id) values ($1, $2) on conflict do nothing",
        [event, caseId],
      ),
    );
  } catch {
    /* měření nesmí rozbít aplikaci */
  }
}

/** Počty pro dashboard (RLS: jen admin). Kroky s případem = počet různých případů. */
export async function funnelCounts(session: Session, days: number) {
  const db = await getDb();
  const rows = await db.asUser(dbClaims(session), (sql) =>
    sql.query<{ event: FunnelEvent; n: number }>(
      `select event, count(distinct coalesce(case_id::text, id::text))::int as n from public.funnel_events
        where created_at > now() - make_interval(days => $1) group by event`,
      [days],
    ),
  );
  return Object.fromEntries(rows.map((r) => [r.event, r.n])) as Partial<
    Record<FunnelEvent, number>
  >;
}
