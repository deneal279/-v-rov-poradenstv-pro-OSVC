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
      title="Poradce vám pomůže s celou žádostí"
      description="Případ poradci předáte spolu s balíčkem podkladů – poradce uvidí výsledek a dokumenty až po vašem souhlasu. Služba je pro vás zdarma."
      action={
        <Link href="/firma/pruvodce/balicek" className={buttonVariants()}>
          Připravit balíček a předat poradci
        </Link>
      }
    />
  );
}

export default function AdvisorPage() {
  return (
    <div className="container-page flex max-w-xl flex-col gap-8 py-8 sm:py-12">
      <h1 className="text-3xl font-extrabold tracking-display text-foreground">
        Probrat s poradcem
      </h1>
      <Suspense>
        <Content />
      </Suspense>
    </div>
  );
}
