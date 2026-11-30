import type { MetadataRoute } from "next";
import { site } from "@/config/site";

/** Aplikace za přihlášením a vývojové stránky se neindexují. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/firma", "/poradce", "/admin", "/api/", "/auth/", "/design"],
      },
    ],
    sitemap: `${site.url}/sitemap.xml`,
    host: site.url,
  };
}
