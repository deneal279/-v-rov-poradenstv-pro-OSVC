import { NextResponse, type NextRequest } from "next/server";
import { isValidIco } from "@/lib/ico";
import { requestMeta } from "@/server/auth/request";
import { rateLimit } from "@/server/registries/deps";
import { lookupPublicCompany } from "@/server/services/public-ares";

/**
 * Veřejné vyhledání firmy v ARES pro kalkulačku (jen po kliknutí na „Načíst z ARES“).
 * Ochrana: platné IČO (kontrolní součet), limit na IP, cache výsledků, jen veřejný výřez údajů.
 */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ ico: string }> }) {
  const { ico } = await ctx.params;
  if (!/^\d{8}$/.test(ico) || !isValidIco(ico))
    return NextResponse.json({ status: "invalid" }, { status: 400 });
  const { ip } = await requestMeta();
  if (ip && !(await rateLimit(`ares-verejne:${ip}`, 20, "1 hour")))
    return NextResponse.json({ status: "rate_limited" }, { status: 429 });
  const result = await lookupPublicCompany(ico);
  return NextResponse.json(result, {
    headers: { "cache-control": "private, max-age=3600" },
  });
}
