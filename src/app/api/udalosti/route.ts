import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requestMeta } from "@/server/auth/request";
import { rateLimit } from "@/server/registries/deps";
import { recordFunnel } from "@/server/telemetry/funnel";

/**
 * Anonymní krok trychtýře z prohlížeče (jen „kalkulačka dokončena“). Bez cookies a osobních údajů.
 * Veřejné – ochrana: pevný seznam událostí, Zod, limit na IP, kontrola původu (proxy).
 */
const body = z.object({ event: z.literal("calculator_completed") });

export async function POST(request: NextRequest) {
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });
  const { ip } = await requestMeta();
  if (ip && !(await rateLimit(`udalost:${ip}`, 30, "1 hour")))
    return NextResponse.json({ ok: false }, { status: 429 });
  await recordFunnel(parsed.data.event);
  return NextResponse.json({ ok: true });
}
