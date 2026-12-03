import "server-only";
import type { PublicProvider } from "@/lib/banks/catalog";
import { getDb } from "../db";

type Row = {
  id: string;
  name: string;
  kind: PublicProvider["kind"];
  products: string[];
  purposes: string[];
  min_amount: string | null;
  max_amount: string | null;
  max_term_months: number | null;
  min_history_months: number | null;
  allows_osvc: boolean;
  rate_from: string | null;
  rate_to: string | null;
  rates_updated_on: string | Date | null;
  processing_days: number | null;
  public_summary: string | null;
  pros: string[];
  cons: string[];
};

const num = (v: string | null) => (v === null ? null : Number(v));

/**
 * Veřejný přehled poskytovatelů. Čte přes funkci, která vrací jen zveřejněné řádky a veřejné
 * sloupce (interní poznámky a kritéria zůstávají skryté).
 */
export async function listPublicProviders(): Promise<PublicProvider[]> {
  const db = await getDb();
  const rows = await db.asSystem((sql) =>
    sql.query<Row>("select * from public.public_bank_catalog()"),
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    kind: r.kind,
    products: r.products,
    purposes: r.purposes,
    minAmount: num(r.min_amount),
    maxAmount: num(r.max_amount),
    maxTermMonths: r.max_term_months,
    minHistoryMonths: r.min_history_months,
    allowsOsvc: r.allows_osvc,
    rateFrom: num(r.rate_from),
    rateTo: num(r.rate_to),
    ratesUpdatedOn:
      r.rates_updated_on === null
        ? null
        : typeof r.rates_updated_on === "string"
          ? r.rates_updated_on.slice(0, 10)
          : r.rates_updated_on.toISOString().slice(0, 10),
    processingDays: r.processing_days,
    summary: r.public_summary,
    pros: r.pros,
    cons: r.cons,
  }));
}
