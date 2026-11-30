import type { Metadata } from "next";
import { AppShell } from "@/components/app/app-shell";

export const metadata: Metadata = { title: "Aplikace", robots: { index: false, follow: false } };

export default function FirmLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
