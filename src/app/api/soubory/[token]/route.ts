import { NextResponse, type NextRequest } from "next/server";
import { isDemo } from "@/server/config";
import { demoFiles } from "@/server/storage";
import { verifyFileToken } from "@/server/storage/signed-token";

/**
 * Demo úložiště: soubor podle krátkodobého podepsaného tokenu (60 s).
 * Na produkci tuto roli plní podepsané URL Supabase Storage – zde 404.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  if (!isDemo) return new NextResponse(null, { status: 404 });
  const payload = verifyFileToken((await params).token);
  if (!payload)
    return NextResponse.json({ error: "Odkaz vypršel. Otevřete dokument znovu." }, { status: 403 });
  const file = demoFiles().get(payload.p);
  if (!file) return new NextResponse(null, { status: 404 });
  const disposition = payload.d
    ? `attachment; filename*=UTF-8''${encodeURIComponent(payload.d)}`
    : "inline";
  return new NextResponse(Buffer.from(file.bytes), {
    headers: {
      "content-type": file.contentType,
      "content-disposition": disposition,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
      "x-frame-options": "SAMEORIGIN",
      "content-security-policy":
        "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'self'",
    },
  });
}
