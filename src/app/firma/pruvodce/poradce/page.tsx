import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { MessagesSquare } from "lucide-react";
import { requireSession } from "@/server/auth/session";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Probrat s poradcem" };

async function Content() {
  await requireSession({ roles: ["firma"], next: "/firma/pruvodce/poradce" });
  return (
    <EmptyState
      icon={MessagesSquare}
      title="Spojení s poradcem připravujeme"
      description="Brzy tu jedním klikem požádáte o konzultaci. Poradce uvidí váš výsledek a podklady až po vašem souhlasu."
      action={
        <Link href="/firma/pruvodce/vysledek" className={buttonVariants({ variant: "secondary" })}>
          Zpět na výsledek
        </Link>
      }
    />
  );
}

export default function AdvisorPage() {
  return (
    <div className="container-page flex max-w-xl flex-col gap-8 py-8 sm:py-12">
      <h1 className="text-3xl font-bold tracking-display text-foreground">Probrat s poradcem</h1>
      <Suspense>
        <Content />
      </Suspense>
    </div>
  );
}
