import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Toaster } from "@/components/ui/toast";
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
  // [DOPLNIT] název aplikace ({{NAZEV}} v CLAUDE.md)
  title: {
    default: "Úvěrová připravenost pro firmy a OSVČ",
    template: "%s · Úvěrová připravenost",
  },
  description:
    "Zjistěte zdarma, kolik si vaše firma může realisticky půjčit, co banka bude chtít a co vám chybí.",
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
        {children}
        <Toaster />
      </body>
    </html>
  );
}
