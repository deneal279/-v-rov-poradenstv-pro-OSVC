import { Suspense } from "react";
import { formatDateTime } from "@/lib/format";
import { requireSession } from "@/server/auth/session";
import { adminAdvisoryOrgs, adminInvitations } from "@/server/services/staff";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { revokeInvitationAction } from "../actions";
import { InviteForm } from "./invite-form";

async function Content() {
  const session = await requireSession({ roles: ["admin"], next: "/admin/pozvanky" });
  const [organizations, invitations] = await Promise.all([
    adminAdvisoryOrgs(session),
    adminInvitations(session),
  ]);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <InviteForm organizations={organizations} />
      <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
        {invitations.map((inv) => {
          const state = inv.accepted_at
            ? { label: "Přijato", tone: "success" as const }
            : inv.revoked_at
              ? { label: "Zrušeno", tone: "neutral" as const }
              : new Date(inv.expires_at) < new Date()
                ? { label: "Vypršelo", tone: "warning" as const }
                : { label: "Čeká", tone: "info" as const };
          return (
            <li
              key={inv.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold text-foreground">{inv.email}</p>
                <p className="text-xs text-muted-foreground">
                  {inv.role === "admin" ? "Administrátor" : "Poradce"} · vytvořeno{" "}
                  {formatDateTime(inv.created_at)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={state.tone}>{state.label}</Badge>
                {state.label === "Čeká" ? (
                  <form action={revokeInvitationAction}>
                    <input type="hidden" name="id" value={inv.id} />
                    <Button type="submit" size="sm" variant="ghost">
                      Zrušit
                    </Button>
                  </form>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function InvitationsPage() {
  return (
    <div className="container-page flex flex-col gap-6 py-8 sm:py-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold tracking-display text-foreground">Pozvánky</h1>
        <p className="text-[1.0625rem] text-neutral-700">
          Poradci a administrátoři se nemohou registrovat sami – jen na pozvánku.
        </p>
      </div>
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
