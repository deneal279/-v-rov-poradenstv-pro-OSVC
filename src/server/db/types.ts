export type Row = Record<string, unknown>;

export interface Sql {
  query<T = Row>(text: string, params?: unknown[]): Promise<T[]>;
}

export type DbClaims = { sub: string; aal: "aal1" | "aal2" };

export interface Database {
  /** Transakce jako přihlášený uživatel: role authenticated + JWT claims → platí RLS. */
  asUser<T>(claims: DbClaims, fn: (sql: Sql) => Promise<T>): Promise<T>;
  /** Transakce jako server (vlastník tabulek, obchází RLS). Jen po serverové kontrole oprávnění! */
  asSystem<T>(fn: (sql: Sql) => Promise<T>): Promise<T>;
}
