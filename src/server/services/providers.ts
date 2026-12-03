import "server-only";
import type { Provider } from "@/lib/advisor/providers";
import { dbClaims, type Session } from "../auth/session";
import { getDb } from "../db";

export type ProviderInput = Omit<Provider, "id"> & { id: string | null };

export async function listProviders(session: Session): Promise<Provider[]> {
  const db = await getDb();
  const rows = await db.asUser(dbClaims(session), (sql) =>
    sql.query<
      Omit<Provider, "rate_from" | "rate_to" | "rates_updated_on"> & {
        min_amount: string | null;
        max_amount: string | null;
        rate_from: string | null;
        rate_to: string | null;
        rates_updated_on: string | Date | null;
      }
    >(
      `select id, name, kind, active, products, purposes, min_amount, max_amount, max_term_months, min_history_months, min_score, allows_osvc, required_docs, notes,
              public_visible, rate_from, rate_to, rates_updated_on, processing_days, public_summary, pros, cons
         from public.bank_providers order by active desc, name`,
    ),
  );
  const num = (v: string | null) => (v === null ? null : Number(v));
  return rows.map((r) => ({
    ...r,
    min_amount: num(r.min_amount),
    max_amount: num(r.max_amount),
    rate_from: num(r.rate_from),
    rate_to: num(r.rate_to),
    rates_updated_on:
      r.rates_updated_on === null
        ? null
        : typeof r.rates_updated_on === "string"
          ? r.rates_updated_on.slice(0, 10)
          : r.rates_updated_on.toISOString().slice(0, 10),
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
    p.public_visible ?? false,
    p.rate_from ?? null,
    p.rate_to ?? null,
    p.rates_updated_on ?? null,
    p.processing_days ?? null,
    p.public_summary ?? null,
    p.pros ?? [],
    p.cons ?? [],
  ];
  const rows = await db.asUser(dbClaims(session), (sql) =>
    p.id
      ? sql.query(
          `update public.bank_providers set name = $1, kind = $2, active = $3, products = $4, purposes = $5, min_amount = $6, max_amount = $7,
             max_term_months = $8, min_history_months = $9, min_score = $10, allows_osvc = $11, required_docs = $12, notes = $13, updated_by = $14,
             public_visible = $15, rate_from = $16, rate_to = $17, rates_updated_on = $18, processing_days = $19, public_summary = $20, pros = $21, cons = $22
           where id = $23 returning id`,
          [...params, p.id],
        )
      : sql.query(
          `insert into public.bank_providers (name, kind, active, products, purposes, min_amount, max_amount, max_term_months, min_history_months, min_score, allows_osvc, required_docs, notes, updated_by,
             public_visible, rate_from, rate_to, rates_updated_on, processing_days, public_summary, pros, cons)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22) returning id`,
          params,
        ),
  );
  if (!rows.length) throw new Error("Uložení se nepovedlo.");
}
