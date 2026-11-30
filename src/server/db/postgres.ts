import "server-only";
import postgres from "postgres";
import { requireEnv } from "../config";
import type { Database, DbClaims, Sql } from "./types";

/**
 * Produkce: přímé spojení na Supabase Postgres (Supavisor, transaction mode).
 * Každá operace uživatele běží v transakci s `set local role authenticated`
 * a JWT claims z ověřené session → platí stejné RLS jako přes PostgREST.
 * [DOPLNIT] DATABASE_URL (pooler, port 6543)
 */
export function createPostgresDatabase(): Database {
  const sql = postgres(requireEnv("DATABASE_URL"), { prepare: false, max: 5, idle_timeout: 20 });
  const wrap = (tx: postgres.TransactionSql): Sql => ({
    async query<T>(text: string, params: unknown[] = []) {
      return (await tx.unsafe(text, params as postgres.ParameterOrJSON<never>[])) as unknown as T[];
    },
  });
  return {
    asUser<T>(claims: DbClaims, fn: (s: Sql) => Promise<T>) {
      return sql.begin(async (tx) => {
        await tx.unsafe("select set_config('request.jwt.claims', $1, true)", [
          JSON.stringify({ sub: claims.sub, role: "authenticated", aal: claims.aal }),
        ]);
        await tx.unsafe("set local role authenticated");
        return fn(wrap(tx));
      }) as Promise<T>;
    },
    asSystem<T>(fn: (s: Sql) => Promise<T>) {
      return sql.begin((tx) => fn(wrap(tx))) as Promise<T>;
    },
  };
}
