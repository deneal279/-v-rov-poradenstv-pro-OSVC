import { Suspense } from "react";
import { requireSession } from "@/server/auth/session";
import { adminAdvisors, adminCases } from "@/server/services/staff";
import { CaseList } from "@/components/app/case-list";
import { Button } from "@/components/ui/button";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { assignAdvisorAction } from "../actions";

async function Content() {
  const session = await requireSession({ roles: ["admin"], next: "/admin/pripady" });
  const [cases, advisors] = await Promise.all([adminCases(session), adminAdvisors(session)]);
  return (
    <CaseList
      cases={cases}
      emptyText="Zatím žádné případy."
      actions={(c) => (
        <form action={assignAdvisorAction} className="flex items-center gap-2">
          <input type="hidden" name="caseId" value={c.id} />
          <label className="sr-only" htmlFor={`poradce-${c.id}`}>
            Poradce pro {c.company_name}
          </label>
          <select
            id={`poradce-${c.id}`}
            name="advisorId"
            defaultValue={c.assigned_advisor_id ?? advisors[0]?.id}
            className="h-9 max-w-40 rounded-md border border-input bg-surface px-2 text-sm"
          >
            {advisors.map((a) => (
              <option key={a.id} value={a.id}>
                {a.full_name ?? a.email}
              </option>
            ))}
          </select>
          <Button type="submit" size="sm" variant="secondary">
            Přiřadit
          </Button>
        </form>
      )}
    />
  );
}

export default function AdminCasesPage() {
  return (
    <div className="container-page flex flex-col gap-6 py-8 sm:py-12">
      <h1 className="text-3xl font-extrabold tracking-display text-foreground">Případy</h1>
      <Suspense
        fallback={
          <LoadingRegion>
            <Skeleton className="h-64 w-full rounded-lg" />
          </LoadingRegion>
        }
      >
        <Content />
      </Suspense>
    </div>
  );
}
