import { Suspense } from "react";
import { connection } from "next/server";
import { requireSession } from "@/server/auth/session";
import {
  advisorBoard,
  advisorNotifications,
  markAdvisorNotificationsRead,
} from "@/server/services/advisor";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { Board } from "./_components/board";
import { AdvisorNotifications } from "./_components/notifications";

async function Content({ searchParams }: { searchParams: Promise<{ zobrazeni?: string }> }) {
  const session = await requireSession({ roles: ["poradce"], next: "/poradce" });
  await connection();
  const [cases, notifications, params] = await Promise.all([
    advisorBoard(session),
    advisorNotifications(session),
    searchParams,
  ]);
  await markAdvisorNotificationsRead(session);
  return (
    <>
      <AdvisorNotifications items={notifications} />
      <Board
        cases={cases}
        nowIso={new Date().toISOString()}
        initialView={params.zobrazeni === "tabulka" ? "tabulka" : "kanban"}
      />
    </>
  );
}

export default function AdvisorHome({
  searchParams,
}: {
  searchParams: Promise<{ zobrazeni?: string }>;
}) {
  return (
    <div className="container-page flex max-w-[90rem] flex-col gap-4 py-6 sm:py-8">
      <h1 className="text-2xl font-extrabold tracking-display text-foreground sm:text-3xl">
        Moje případy
      </h1>
      <Suspense
        fallback={
          <LoadingRegion label="Načítáme případy…">
            <Skeleton className="h-14 w-full rounded-lg" />
            <div className="grid gap-3 lg:grid-cols-5">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="h-64 rounded-lg" />
              ))}
            </div>
          </LoadingRegion>
        }
      >
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
