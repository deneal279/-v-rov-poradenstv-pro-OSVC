import Link from "next/link";
import { Suspense } from "react";
import { FolderKanban, MailPlus } from "lucide-react";
import { requireSession } from "@/server/auth/session";
import { adminCases, adminInvitations } from "@/server/services/staff";
import { Card } from "@/components/ui/card";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";

async function Stats() {
  const session = await requireSession({ roles: ["admin"], next: "/admin" });
  const [cases, invitations] = await Promise.all([adminCases(session), adminInvitations(session)]);
  const unassigned = cases.filter((c) => !c.assigned_advisor_id).length;
  const pending = invitations.filter((i) => !i.accepted_at && !i.revoked_at).length;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Link href="/admin/pripady" className="rounded-lg focus-visible:outline-2">
        <Card className="flex h-full flex-col gap-2 p-5 hover:border-petrol-300">
          <FolderKanban aria-hidden className="size-6 text-primary" />
          <p className="text-3xl font-bold text-foreground nums">{cases.length}</p>
          <p className="text-sm text-neutral-700">případů, z toho {unassigned} bez poradce</p>
        </Card>
      </Link>
      <Link href="/admin/pozvanky" className="rounded-lg focus-visible:outline-2">
        <Card className="flex h-full flex-col gap-2 p-5 hover:border-petrol-300">
          <MailPlus aria-hidden className="size-6 text-primary" />
          <p className="text-3xl font-bold text-foreground nums">{pending}</p>
          <p className="text-sm text-neutral-700">nevyřízených pozvánek</p>
        </Card>
      </Link>
    </div>
  );
}

export default function AdminHome() {
  return (
    <div className="container-page flex flex-col gap-6 py-8 sm:py-12">
      <h1 className="text-3xl font-extrabold tracking-display text-foreground">Administrace</h1>
      <Suspense
        fallback={
          <LoadingRegion>
            <Skeleton className="h-32 w-full rounded-lg" />
          </LoadingRegion>
        }
      >
        <Stats />
      </Suspense>
    </div>
  );
}
