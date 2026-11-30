import "server-only";
import type { Provider } from "@/lib/advisor/providers";
import { dbClaims, type Session } from "../auth/session";
import { getDb } from "../db";

export type ProviderInput = Omit<Provider, "id"> & { id: string | null };

export async function listProviders(session: Session): Promise<Provider[]> {
  const db = await getDb();
  const rows = await db.asUser(dbClaims(session), (sql) =>
    sql.query<Provider & { min_amount: string | null; max_amount: string | null }>(
      `select id, name, kind, active, products, purposes, min_amount, max_amount, max_term_months, min_history_months, min_score, allows_osvc, required_docs, notes
         from public.bank_providers order by active desc, name`,
    ),
  );
  return rows.map((r) => ({
    ...r,
    min_amount: r.min_amount === null ? null : Number(r.min_amount),
    max_amount: r.max_amount === null ? null : Number(r.max_amount),
  }));
}

/** Uložení řádku matice – RLS pustí jen admina s 2FA. */
export async function saveProvider(session: Session, p: ProviderInput) {
  const db = await getDb();
  const params = [
    p.name,
    p.kind,
    p.active,
    p.products,
    p.purposes,
    p.min_amount,
    p.max_amount,
    p.max_term_months,
    p.min_history_months,
    p.min_score,
    p.allows_osvc,
    p.required_docs,
    p.notes,
    session.userId,
  ];
  const rows = await db.asUser(dbClaims(session), (sql) =>
    p.id
      ? sql.query(
          `update public.bank_providers set name = $1, kind = $2, active = $3, products = $4, purposes = $5, min_amount = $6, max_amount = $7,
             max_term_months = $8, min_history_months = $9, min_score = $10, allows_osvc = $11, required_docs = $12, notes = $13, updated_by = $14
           where id = $15 returning id`,
          [...params, p.id],
        )
      : sql.query(
          `insert into public.bank_providers (name, kind, active, products, purposes, min_amount, max_amount, max_term_months, min_history_months, min_score, allows_osvc, required_docs, notes, updated_by)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) returning id`,
          params,
        ),
  );
  if (!rows.length) throw new Error("Uložení se nepovedlo.");
}
