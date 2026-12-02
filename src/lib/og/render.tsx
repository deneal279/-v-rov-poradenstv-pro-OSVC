import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { site } from "@/config/site";

export const ogSize = { width: 1200, height: 630 };
export const ogContentType = "image/png";

const fontsPromise = Promise.all([
  readFile(join(process.cwd(), "src/assets/og/manrope-500-og.ttf")),
  readFile(join(process.cwd(), "src/assets/og/manrope-800-og.ttf")),
]);

/** Jednotný OG obrázek 1200×630: značka, nadpis, podtitulek. Generuje se při buildu. */
export async function renderOgImage({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
}) {
  const [regular, bold] = await fontsPromise;
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "72px 80px",
        background: "#ffffff",
        fontFamily: "Manrope",
        color: "#161c20",
        position: "relative",
      }}
    >
      <div
        style={{
          position: "absolute",
          right: -120,
          top: -120,
          width: 520,
          height: 520,
          borderRadius: 9999,
          border: "64px solid #ccf0f2",
          display: "flex",
        }}
      />
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: 16,
            background: "#0b7a86",
            display: "flex",
          }}
        />
        <div style={{ fontSize: 32, fontWeight: 800, letterSpacing: -0.5 }}>{site.name}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 24, maxWidth: 960 }}>
        <div style={{ fontSize: 28, fontWeight: 500, color: "#0b7a86" }}>{eyebrow}</div>
        <div
          style={{
            fontSize: title.length > 48 ? 60 : 72,
            fontWeight: 800,
            lineHeight: 1.08,
            letterSpacing: -1.5,
          }}
        >
          {title}
        </div>
        {subtitle ? (
          <div style={{ fontSize: 30, fontWeight: 500, color: "#515d62" }}>{subtitle}</div>
        ) : null}
      </div>
      <div style={{ display: "flex", gap: 16, fontSize: 24, fontWeight: 500, color: "#3c464b" }}>
        <span>Zdarma</span>
        <span style={{ color: "#84919a" }}>·</span>
        <span>Bez registrace</span>
        <span style={{ color: "#84919a" }}>·</span>
        <span>Pro firmy a OSVČ</span>
      </div>
    </div>,
    {
      ...ogSize,
      fonts: [
        { name: "Manrope", data: regular, weight: 500, style: "normal" },
        { name: "Manrope", data: bold, weight: 800, style: "normal" },
      ],
    },
  );
}
