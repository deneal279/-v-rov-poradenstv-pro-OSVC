import type { MetadataRoute } from "next";
import { routes, site } from "@/config/site";
import { articles } from "@/content/clanky";

export default function sitemap(): MetadataRoute.Sitemap {
  const updated = "2026-11-30";
  const pages: MetadataRoute.Sitemap = [
    { url: site.url, lastModified: updated, changeFrequency: "weekly", priority: 1 },
    {
      url: `${site.url}${routes.calculator}`,
      lastModified: updated,
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${site.url}${routes.banks}`,
      lastModified: "2026-12-03",
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${site.url}${routes.articles}`,
      lastModified: updated,
      changeFrequency: "weekly",
      priority: 0.7,
    },
    ...articles.map((article) => ({
      url: `${site.url}/${article.slug}`,
      lastModified: article.modified,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
  ];
  // Právní stránky a „Kdo jsme“ až po doplnění textů (site.legalDraft = false).
  if (!site.legalDraft) {
    for (const path of [routes.about, routes.privacy, routes.terms, routes.cookies]) {
      pages.push({
        url: `${site.url}${path}`,
        lastModified: updated,
        changeFrequency: "yearly",
        priority: 0.3,
      });
    }
  }
  return pages;
}
