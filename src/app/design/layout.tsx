import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Toaster } from "@/components/ui/toast";

export const metadata: Metadata = {
  title: "Design systém",
  robots: { index: false, follow: false },
};

/** Stránka /design je dostupná jen ve vývoji. V produkci vrací 404. */
export default function DesignLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <>
      {children}
      <Toaster />
    </>
  );
}
