import type { Metadata } from "next";
import { AppShell } from "@/components/app/app-shell";

export const metadata: Metadata = { title: "Poradce", robots: { index: false, follow: false } };

export default function AdvisorLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="advisor-scope min-h-dvh">
      <AppShell>{children}</AppShell>
    </div>
  );
}
