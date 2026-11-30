import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireSession } from "@/server/auth/session";
import { nextFirmStep } from "@/server/services/firm";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";

/** Žádný prázdný dashboard: firma jde vždy rovnou na další krok. */
async function Redirector() {
  const session = await requireSession({ roles: ["firma"], next: "/firma" });
  redirect(await nextFirmStep(session));
  return null;
}

export default function FirmHome() {
  return (
    <div className="container-page max-w-xl py-10">
      <Suspense
        fallback={
          <LoadingRegion label="Načítáme váš další krok…">
            <Skeleton className="h-8 w-2/3" />
          </LoadingRegion>
        }
      >
        <Redirector />
      </Suspense>
    </div>
  );
}
