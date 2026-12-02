import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireSession } from "@/server/auth/session";
import { ensureEsg } from "@/server/services/esg";
import { packageContext } from "@/server/services/package";
import { Alert } from "@/components/ui/alert";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { EsgWizard } from "./esg-wizard";

export const metadata: Metadata = { title: "ESG dotazník" };

async function Content() {
  const session = await requireSession({ roles: ["firma"], next: "/firma/pruvodce/balicek/esg" });
  const ctx = await packageContext(session);
  if (!ctx) redirect("/firma/pruvodce/vysledek");
  const esg = await ensureEsg(session, {
    caseId: ctx.kase.id,
    nace: ctx.company.nace ?? [],
    insolvency: ctx.analysis.input.entity.insolvency,
    isNaturalPerson: ctx.company.is_natural_person,
    purpose: ctx.kase.purpose_category,
  });
  return (
    <EsgWizard
      initial={esg.answers}
      prefilled={esg.prefilled}
      editable={ctx.kase.status === "vysledek"}
    />
  );
}

export default function EsgPage() {
  return (
    <div className="container-page flex max-w-2xl flex-col gap-6 py-8 sm:py-12">
      <Link
        href="/firma/pruvodce/balicek"
        className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-primary underline underline-offset-2"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Balíček
      </Link>
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold tracking-display text-foreground">ESG dotazník</h1>
        <p className="text-muted-foreground">
          Banky se u úvěrů ptají, jak firma zachází s energií, lidmi a pravidly (tzv. ESG). Je to
          pár krátkých otázek – co jsme mohli, jsme předvyplnili. „Nevím“ je v pořádku.
        </p>
      </div>
      <Alert tone="info">
        Otázky jsou zjednodušené pro malé firmy. Oficiální formulář podle vzoru České bankovní
        asociace s vámi doplní poradce.
      </Alert>
      <Suspense
        fallback={
          <LoadingRegion label="Načítáme dotazník…">
            <Skeleton className="h-96 w-full rounded-lg" />
          </LoadingRegion>
        }
      >
        <Content />
      </Suspense>
    </div>
  );
}
