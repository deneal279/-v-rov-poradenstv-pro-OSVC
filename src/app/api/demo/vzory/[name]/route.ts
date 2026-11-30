import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import { DEMO_SAMPLES } from "@/lib/documents/demo-samples";
import { isDemo } from "@/server/config";

/** Fiktivní vzorové dokumenty ke stažení – jen v demo režimu. */

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;
  const sample = DEMO_SAMPLES.find((s) => s.name === name);
  if (!isDemo || !sample) return new NextResponse(null, { status: 404 });
  const bytes = await readFile(join(process.cwd(), "fixtures/dokumenty", sample.name));
  return new NextResponse(bytes, {
    headers: {
      "content-type": sample.type,
      "content-disposition": `attachment; filename="${sample.name}"`,
      "x-content-type-options": "nosniff",
    },
  });
}
