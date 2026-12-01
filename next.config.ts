import type { NextConfig } from "next";
import createMDX from "@next/mdx";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  pageExtensions: ["ts", "tsx", "mdx"],
  poweredByHeader: false,
  // PGlite (demo databáze) načítá WASM soubory – nebalit do serverového bundle.
  serverExternalPackages: ["@electric-sql/pglite", "@react-pdf/renderer"],
  // Soubory čtené za běhu (demo databáze, vzorové dokumenty, písma pro PDF) – aby je hosting přibalil.
  outputFileTracingIncludes: {
    "/**": [
      "./supabase/migrations/*.sql",
      "./supabase/tests/00_supabase_shim.sql",
      "./supabase/seed.sql",
      "./supabase/demo/*.sql",
      "./fixtures/dokumenty/**",
      "./assets/fonts/**",
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

const withMDX = createMDX({
  options: {
    // Turbopack: pluginy jako řetězce.
    remarkPlugins: ["remark-gfm"],
  },
});

export default withMDX(nextConfig);
