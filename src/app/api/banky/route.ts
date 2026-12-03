import { NextResponse } from "next/server";
import { listPublicProviders } from "@/server/services/public-catalog";

/**
 * Veřejný přehled poskytovatelů pro párování v kalkulačce. Kalkulačka si seznam stáhne
 * a páruje v prohlížeči – údaje firmy se na server neposílají.
 */
export async function GET() {
  try {
    const providers = await listPublicProviders();
    return NextResponse.json(
      { providers },
      { headers: { "cache-control": "public, max-age=300, stale-while-revalidate=3600" } },
    );
  } catch {
    return NextResponse.json({ providers: [] }, { status: 503 });
  }
}
