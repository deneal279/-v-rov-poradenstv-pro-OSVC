import Script from "next/script";

/**
 * Plausible – cookieless. Načte se jen, když je nastavená doména,
 * a až po načtení stránky (neblokuje LCP ani INP).
 */
export function AnalyticsScript() {
  const domain = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN;
  if (!domain) return null;
  const src = process.env.NEXT_PUBLIC_PLAUSIBLE_SRC ?? "https://plausible.io/js/script.js";
  return <Script src={src} data-domain={domain} strategy="lazyOnload" />;
}
