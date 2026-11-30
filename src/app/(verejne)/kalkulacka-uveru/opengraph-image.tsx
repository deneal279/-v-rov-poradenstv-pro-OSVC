import { ogContentType, ogSize, renderOgImage } from "@/lib/og/render";

export const alt = "Kalkulačka podnikatelského úvěru";
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  return renderOgImage({
    eyebrow: "Kalkulačka",
    title: "Kalkulačka podnikatelského úvěru",
    subtitle: "5 údajů, výsledek hned, bez registrace",
  });
}
