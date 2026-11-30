import type { Metadata } from "next";
import { AppShell } from "@/components/app/app-shell";
import { THEME_SCRIPT } from "@/components/app/theme-script";

export const metadata: Metadata = { title: "Poradce", robots: { index: false, follow: false } };

export default function AdvisorLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="advisor-scope min-h-dvh">
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <AppShell>{children}</AppShell>
    </div>
  );
}
