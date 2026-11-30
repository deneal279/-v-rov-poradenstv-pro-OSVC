import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Package } from "lucide-react";
import { requireSession } from "@/server/auth/session";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Stepper } from "@/components/ui/stepper";
import { WIZARD_STEPS } from "../../_steps";

export const metadata: Metadata = { title: "Krok 5: Balíček pro banku" };

async function Content() {
  await requireSession({ roles: ["firma"], next: "/firma/pruvodce/balicek" });
  return (
    <EmptyState
      icon={Package}
      title="Balíček pro banku připravujeme"
      description="V další fázi tu z potvrzených čísel a dokumentů vytvoříte PDF balíček, který poradce předá bance."
      action={
        <Link href="/firma/pruvodce/vysledek" className={buttonVariants({ variant: "secondary" })}>
          Zpět na výsledek
        </Link>
      }
    />
  );
}

export default function PackagePage() {
  return (
    <div className="container-page flex max-w-xl flex-col gap-8 py-8 sm:py-12">
      <Stepper steps={WIZARD_STEPS} current={5} nextHint={null} />
      <h1 className="text-3xl font-bold tracking-display text-foreground">Balíček pro banku</h1>
      <Suspense>
        <Content />
      </Suspense>
    </div>
  );
}
