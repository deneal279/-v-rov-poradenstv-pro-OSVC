import type { NextConfig } from "next";
import createMDX from "@next/mdx";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  pageExtensions: ["ts", "tsx", "mdx"],
  poweredByHeader: false,
  // PGlite (demo databáze) načítá WASM soubory – nebalit do serverového bundle.
  serverExternalPackages: ["@electric-sql/pglite", "@react-pdf/renderer"],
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
