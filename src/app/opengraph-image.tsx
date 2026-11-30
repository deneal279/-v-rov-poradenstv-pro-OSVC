import { ogContentType, ogSize, renderOgImage } from "@/lib/og/render";

export const alt = "Kolik vám banka může půjčit? Spočítejte si to zdarma.";
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  return renderOgImage({
    eyebrow: "Pro malé firmy a OSVČ",
    title: "Kolik vám banka může půjčit a co vám chybí?",
    subtitle: "Orientační výsledek za minutu",
  });
}
