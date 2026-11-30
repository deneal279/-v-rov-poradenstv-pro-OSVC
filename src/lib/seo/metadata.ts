import type { Metadata } from "next";
import { site } from "@/config/site";

const defaultOgImage = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: "Kolik vám banka může půjčit? Spočítejte si to zdarma.",
};

type PageMetadataInput = {
  /** Titulek bez názvu webu (ten doplní šablona v root layoutu). */
  title: string;
  description: string;
  /** Kanonická cesta, např. „/kalkulacka-uveru“. */
  path: string;
  noindex?: boolean;
  type?: "website" | "article";
  publishedTime?: string;
  modifiedTime?: string;
  /** Titulek bez šablony (např. na úvodní stránce). */
  absoluteTitle?: boolean;
};

/** Jednotná metadata: title, description, canonical, Open Graph, Twitter, robots. */
export function pageMetadata({
  title,
  description,
  path,
  noindex = false,
  type = "website",
  publishedTime,
  modifiedTime,
  absoluteTitle = false,
}: PageMetadataInput): Metadata {
  const url = path === "/" ? "/" : path;
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type,
      url,
      title,
      description,
      siteName: site.name,
      locale: site.locale,
      // Výchozí obrázek; stránky s vlastním opengraph-image.tsx ho přepíšou (souborová metadata mají přednost).
      images: [defaultOgImage],
      ...(type === "article" ? { publishedTime, modifiedTime } : {}),
    },
    twitter: { card: "summary_large_image", title, description, images: [defaultOgImage.url] },
    robots: noindex ? { index: false, follow: true } : { index: true, follow: true },
  };
}

export function absoluteUrl(path: string) {
  return `${site.url}${path === "/" ? "" : path}`;
}
