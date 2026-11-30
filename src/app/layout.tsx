import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { site } from "@/config/site";
import { AnalyticsScript } from "@/components/site/analytics-script";
import { DemoBanner } from "@/components/app/demo-banner";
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
  themeColor: "#0b5c5c",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="cs" className={manrope.variable}>
      <body className="min-h-dvh">
        <DemoBanner />
        {children}
        <AnalyticsScript />
      </body>
    </html>
  );
}
