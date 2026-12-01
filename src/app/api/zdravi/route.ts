import { NextResponse } from "next/server";
import { getDb } from "@/server/db";

/** Stav pro externí monitoring dostupnosti (uptime). Bez dat a bez detailů. */
export async function GET() {
  const started = Date.now();
  try {
    const db = await getDb();
    await db.asSystem((sql) => sql.query("select 1"));
    return NextResponse.json(
      { status: "ok", db_ms: Date.now() - started },
      { headers: { "cache-control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { status: "error" },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
}
