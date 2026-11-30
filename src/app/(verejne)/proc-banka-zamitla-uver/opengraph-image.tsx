import { getArticle } from "@/content/clanky";
import { ogContentType, ogSize, renderOgImage } from "@/lib/og/render";

const article = getArticle("proc-banka-zamitla-uver");

export const alt = article.title;
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  return renderOgImage({
    eyebrow: "Průvodce",
    title: article.navLabel,
    subtitle: article.seoTitle.split(" – ")[1],
  });
}
