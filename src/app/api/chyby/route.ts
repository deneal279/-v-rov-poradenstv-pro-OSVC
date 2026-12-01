import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requestMeta } from "@/server/auth/request";
import { rateLimit } from "@/server/registries/deps";
import { captureMessage } from "@/server/telemetry/sentry";

/** Chyby z prohlížeče (hranice chyb) → Sentry. Veřejné: Zod, limit na IP, žádná data formulářů. */
const body = z.object({
  message: z.string().max(300),
  digest: z.string().max(100).optional(),
  path: z.string().max(200),
});

export async function POST(request: NextRequest) {
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });
  const { ip } = await requestMeta();
  if (ip && !(await rateLimit(`chyba:${ip}`, 20, "1 hour")))
    return NextResponse.json({ ok: false }, { status: 429 });
  await captureMessage(`Klient: ${parsed.data.message}`, "error", {
    path: parsed.data.path.split("?")[0],
    digest: parsed.data.digest ?? "",
  });
  return NextResponse.json({ ok: true });
}
