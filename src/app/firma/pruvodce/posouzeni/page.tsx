import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { UserRoundSearch } from "lucide-react";
import { requireSession } from "@/server/auth/session";
import { firmState } from "@/server/services/firm";
import { Alert } from "@/components/ui/alert";
import { CaseStatusBadge, type CaseStatus } from "@/components/ui/case-status-badge";
import { Card } from "@/components/ui/card";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Posouzení poradcem" };

async function Content() {
  const session = await requireSession({ roles: ["firma"], next: "/firma/pruvodce/posouzeni" });
  const state = await firmState(session);
  const c = state.activeCase;
  if (!c?.consumer_purpose_flag) redirect("/firma");
  return (
    <div className="flex flex-col gap-6">
      <Card className="flex flex-col gap-4 p-5 sm:p-6">
        <span className="grid size-12 place-items-center rounded-full bg-primary-soft text-primary">
          <UserRoundSearch aria-hidden className="size-6" />
        </span>
        <h1 className="text-3xl font-extrabold tracking-display text-foreground">
          Tohle s vámi probere poradce
        </h1>
        <p className="text-[1.0625rem] leading-7 text-neutral-700">
          Pomáháme jen s úvěry na podnikání. Z vašeho popisu to vypadá, že by peníze mohly jít i na
          osobní potřebu. To nevadí – jen to nejde vyřídit automaticky. Případ jsme předali poradci,
          který vás kontaktuje a spolu vyjasníte další postup.
        </p>
        {c.consumer_purpose_reason ? (
          <p className="text-sm text-muted-foreground">{c.consumer_purpose_reason}</p>
        ) : null}
        <CaseStatusBadge status={c.status as CaseStatus} className="w-fit" />
      </Card>
      <Alert tone="info" title="Jde o podnikání?">
        Napište to prosím poradci, až se ozve – stačí krátce vysvětlit, jak peníze ve firmě
        využijete.
      </Alert>
      <Link
        href="/firma/nastaveni/moje-data"
        className="w-fit text-sm font-semibold text-primary underline underline-offset-4"
      >
        Moje data
      </Link>
    </div>
  );
}

export default function ReviewPage() {
  return (
    <div className="container-page flex max-w-xl flex-col gap-8 py-8 sm:py-12">
      <Suspense
        fallback={
          <LoadingRegion label="Načítáme…">
            <Skeleton className="h-64 w-full rounded-xl" />
          </LoadingRegion>
        }
      >
        <Content />
      </Suspense>
    </div>
  );
}
