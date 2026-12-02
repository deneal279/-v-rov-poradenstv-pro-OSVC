import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { site } from "@/config/site";
import { AnalyticsScript } from "@/components/site/analytics-script";
import { DemoBanner } from "@/components/app/demo-banner";
import { THEME_SCRIPT } from "@/components/app/theme-script";
import { SkipLink } from "@/components/ui/skip-link";
import "./globals.css";

/**
 * Manrope (variabilní 200–800), self-hosted, podmnožina Latin + Latin Extended (celá čeština).
 * Licence: src/app/fonts/Manrope-OFL.txt
 */
const manrope = localFont({
  src: "./fonts/manrope-cz.woff2",
  weight: "200 800",
  style: "normal",
  display: "swap",
  variable: "--font-manrope",
  adjustFontFallback: "Arial",
  preload: true,
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.name} pro firmy a OSVČ`,
    template: `%s | ${site.name}`,
  },
  description: site.description,
  applicationName: site.name,
  openGraph: { siteName: site.name, locale: site.locale, type: "website" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#0b7a86",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="cs" className={manrope.variable} suppressHydrationWarning>
      <head>
        {/* Tmavý režim poradce (bez probliknutí); platí jen v části .advisor-scope. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-dvh">
        {/* První prvek pro klávesnici a čtečky – před demo lištou i hlavičkou. */}
        <SkipLink />
        <DemoBanner />
        {children}
        <AnalyticsScript />
      </body>
    </html>
  );
}
