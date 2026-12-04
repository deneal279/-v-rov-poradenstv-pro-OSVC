import "server-only";
import { isDemo } from "../config";
import { getDb } from "../db";
import { createDemoRegistryFetch } from "./demo-fetch";
import { CACHE_TTL_MS, type CheckOutcome, type RegistryDeps, type RegistrySource } from "./types";

/** Limity odchozích dotazů na služby (za hodinu). ADIS: oficiálně 2 000/h – držíme rezervu. */
const OUTBOUND_LIMITS: Record<string, number> = {
  "out:ares": 1000,
  "out:ares_vr": 1000,
  "out:isir": 1000,
  "out:dph": 1500,
};

export function registryDeps(): RegistryDeps {
  return {
    fetch: isDemo ? createDemoRegistryFetch() : fetch,
    now: () => new Date(),
    report: async (source, outcome, reason, ms) => {
      const { recordService } = await import("../telemetry/monitoring");
      await recordService(source, outcome, reason, ms);
    },
    cache: {
      async get<T>(source: RegistrySource, key: string) {
        const db = await getDb();
        const [row] = await db.asSystem((sql) =>
          sql.query<{ status: CheckOutcome<T>["status"]; payload: CheckOutcome<T> }>(
            "select status, payload from private.registry_cache where source = $1 and cache_key = $2 and expires_at > now()",
            [source, key],
          ),
        );
        return row?.payload ?? null;
      },
      async set<T>(source: RegistrySource, key: string, outcome: CheckOutcome<T>) {
        const db = await getDb();
        const status = outcome.status === "not_applicable" ? "ok" : outcome.status;
        await db.asSystem((sql) =>
          sql.query(
            `insert into private.registry_cache (source, cache_key, status, payload, fetched_at, expires_at)
             values ($1, $2, $3, $4::jsonb, now(), now() + make_interval(secs => $5))
             on conflict (source, cache_key) do update
               set status = excluded.status, payload = excluded.payload, fetched_at = excluded.fetched_at, expires_at = excluded.expires_at`,
            [source, key, status, JSON.stringify(outcome), CACHE_TTL_MS[outcome.status] / 1000],
          ),
        );
      },
    },
    allow: (bucket) => rateLimit(bucket, OUTBOUND_LIMITS[bucket] ?? 1000, "1 hour"),
  };
}

/** Pevné okno v DB – funguje napříč instancemi serveru. */
export async function rateLimit(bucket: string, limit: number, window: string) {
  const db = await getDb();
  const [row] = await db.asSystem((sql) =>
    sql.query<{ ok: boolean }>("select private.rate_limit_hit($1, $2, $3::interval) as ok", [
      bucket,
      limit,
      window,
    ]),
  );
  return row?.ok ?? false;
}
