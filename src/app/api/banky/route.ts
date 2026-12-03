import { NextResponse } from "next/server";
import { requestMeta } from "@/server/auth/request";
import { rateLimit } from "@/server/registries/deps";
import { listPublicProviders } from "@/server/services/public-catalog";

/**
 * Veřejný přehled poskytovatelů pro párování v kalkulačce. Kalkulačka si seznam stáhne
 * a páruje v prohlížeči – údaje firmy se na server neposílají.
 * Veřejné – ochrana: jen čtení, jen veřejné sloupce (funkce public_bank_catalog), limit na IP, cache.
 */
export async function GET() {
  const { ip } = await requestMeta();
  if (ip && !(await rateLimit(`banky:${ip}`, 120, "1 hour")))
    return NextResponse.json({ providers: [] }, { status: 429 });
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
