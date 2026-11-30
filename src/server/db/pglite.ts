import "server-only";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite, type Transaction } from "@electric-sql/pglite";
import type { Database, DbClaims, Sql } from "./types";

const migrations = readdirSync(join(process.cwd(), "supabase/migrations"))
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => `supabase/migrations/${f}`);

const files = [
  "supabase/tests/00_supabase_shim.sql",
  ...migrations,
  "supabase/seed.sql",
  "supabase/demo/demo_auth.sql",
];

function wrap(tx: Transaction | PGlite): Sql {
  return {
    async query<T>(text: string, params: unknown[] = []) {
      const result = await tx.query<T>(text, params);
      return result.rows;
    },
  };
}

/** Demo databáze v paměti serveru. Po restartu se vrátí do výchozího stavu. */
export async function createPgliteDatabase(
  seed: (db: Database) => Promise<void>,
): Promise<Database> {
  const pg = new PGlite();
  for (const file of files) await pg.exec(readFileSync(join(process.cwd(), file), "utf8"));

  // PGlite má jedno spojení – transakce řadíme za sebe.
  let queue: Promise<unknown> = Promise.resolve();
  const serialize = <T>(fn: () => Promise<T>): Promise<T> => {
    const run = queue.then(fn, fn);
    queue = run.catch(() => undefined);
    return run;
  };

  const database: Database = {
    asUser<T>(claims: DbClaims, fn: (sql: Sql) => Promise<T>) {
      return serialize(() =>
        pg.transaction(async (tx) => {
          await tx.query("select set_config('request.jwt.claims', $1, true)", [
            JSON.stringify({ sub: claims.sub, role: "authenticated", aal: claims.aal }),
          ]);
          await tx.exec("set local role authenticated");
          return fn(wrap(tx));
        }),
      );
    },
    asSystem<T>(fn: (sql: Sql) => Promise<T>) {
      return serialize(() => pg.transaction(async (tx) => fn(wrap(tx))));
    },
  };
  await seed(database);
  return database;
}
