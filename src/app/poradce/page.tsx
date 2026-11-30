import { Suspense } from "react";
import { requireSession } from "@/server/auth/session";
import { advisorCases } from "@/server/services/staff";
import { CaseList } from "@/components/app/case-list";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";

async function Content() {
  const session = await requireSession({ roles: ["poradce"], next: "/poradce" });
  const cases = await advisorCases(session);
  return (
    <CaseList
      cases={cases}
      emptyText="Zatím vám administrátor nepřiřadil žádný případ. Ostatní případy nevidíte."
    />
  );
}

export default function AdvisorHome() {
  return (
    <div className="container-page flex flex-col gap-6 py-8 sm:py-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-display text-foreground">Moje případy</h1>
        <p className="text-[1.0625rem] text-neutral-700">
          Vidíte jen případy, které vám přiřadil administrátor.
        </p>
      </div>
      <Suspense
        fallback={
          <LoadingRegion label="Načítáme případy…">
            <Skeleton className="h-48 w-full rounded-lg" />
          </LoadingRegion>
        }
      >
        <Content />
      </Suspense>
    </div>
  );
}
