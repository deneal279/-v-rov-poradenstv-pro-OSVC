import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Construction } from "lucide-react";
import { purposeLabels, type LoanPurpose } from "@/lib/scoring/config";
import { formatCzk } from "@/lib/format";
import { requireSession } from "@/server/auth/session";
import { firmState } from "@/server/services/firm";
import { Alert } from "@/components/ui/alert";
import { CaseStatusBadge, type CaseStatus } from "@/components/ui/case-status-badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { Stepper } from "@/components/ui/stepper";
import { WIZARD_STEPS } from "../../_steps";

export const metadata: Metadata = { title: "Krok 2: Účel" };

async function Content() {
  const session = await requireSession({ roles: ["firma"], next: "/firma/pruvodce/ucel" });
  const state = await firmState(session);
  if (!state.company) redirect("/firma/pruvodce/ico");
  const calc = state.activeCase?.calculator_input as {
    turnover?: number;
    purpose?: LoanPurpose;
  } | null;
  return (
    <div className="flex flex-col gap-6">
      <Card className="flex flex-col gap-3 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-lg font-bold text-foreground">{state.company.name}</p>
          {state.activeCase ? (
            <CaseStatusBadge status={state.activeCase.status as CaseStatus} />
          ) : null}
        </div>
        <p className="text-sm text-muted-foreground nums">IČO {state.company.ico}</p>
        {calc ? (
          <Alert tone="success" title="Údaje z kalkulačky máme">
            {calc.purpose ? <>Účel: {purposeLabels[calc.purpose]}. </> : null}
            {typeof calc.turnover === "number" ? <>Obrat: {formatCzk(calc.turnover)}.</> : null}
          </Alert>
        ) : null}
      </Card>
      <EmptyState
        icon={Construction}
        title="Tento krok připravujeme"
        description="Další krok (účel a požadovaná částka) přijde v příští fázi. Mezitím si můžete prohlédnout, co o vás evidujeme."
        action={
          <Link
            href="/firma/nastaveni/moje-data"
            className="font-semibold text-primary underline underline-offset-4"
          >
            Moje data
          </Link>
        }
      />
    </div>
  );
}

export default function PurposePage() {
  return (
    <div className="container-page flex max-w-xl flex-col gap-8 py-8 sm:py-12">
      <Stepper steps={WIZARD_STEPS} current={2} />
      <h1 className="text-3xl font-bold tracking-display text-foreground">
        Na co a kolik potřebujete?
      </h1>
      <Suspense
        fallback={
          <LoadingRegion label="Načítáme…">
            <Skeleton className="h-40 w-full rounded-xl" />
          </LoadingRegion>
        }
      >
        <Content />
      </Suspense>
    </div>
  );
}
