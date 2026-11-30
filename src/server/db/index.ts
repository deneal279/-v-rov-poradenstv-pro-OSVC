import "server-only";
import { connection } from "next/server";
import { isDemo } from "../config";
import type { Database } from "./types";

export type { Database, DbClaims, Sql } from "./types";

const globalForDb = globalThis as unknown as { __uvDb?: Promise<Database> };

/** Jediný přístup k databázi v aplikaci. Data se čtou vždy při požadavku (nikdy při prerenderu). */
export async function getDb(): Promise<Database> {
  await connection();
  if (!globalForDb.__uvDb) {
    globalForDb.__uvDb = (async () => {
      if (isDemo) {
        const { createPgliteDatabase } = await import("./pglite");
        const { seedDemo } = await import("../demo/seed");
        return createPgliteDatabase(seedDemo);
      }
      const { createPostgresDatabase } = await import("./postgres");
      return createPostgresDatabase();
    })();
  }
  return globalForDb.__uvDb;
}
