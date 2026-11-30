import Link from "next/link";
import { Bell } from "lucide-react";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { notificationText } from "@/server/services/notifications";
import type { advisorNotifications } from "@/server/services/advisor";

export function AdvisorNotifications({
  items,
}: {
  items: Awaited<ReturnType<typeof advisorNotifications>>;
}) {
  const unread = items.filter((n) => !n.read_at).length;
  return (
    <details className="group rounded-lg border border-border bg-surface" open={unread > 0}>
      <summary className="flex cursor-pointer items-center gap-2 p-3 font-semibold text-foreground">
        <Bell aria-hidden className="size-4 text-primary" />
        Upozornění
        {unread ? (
          <span className="rounded-full bg-primary px-2 text-xs text-primary-foreground nums">
            {unread} nových
          </span>
        ) : (
          <span className="text-sm font-normal text-muted-foreground">nic nového</span>
        )}
      </summary>
      {items.length ? (
        <ul className="flex flex-col divide-y divide-border border-t border-border">
          {items.slice(0, 8).map((n) => (
            <li
              key={n.id}
              className="flex flex-col gap-0.5 px-3 py-2 text-sm"
              data-notification={n.kind}
            >
              <span className={cn("text-foreground", !n.read_at && "font-semibold")}>
                {n.company ? `${n.company}: ` : ""}
                {notificationText(n.payload as never, n.kind, n.case_id).body}
              </span>
              <span className="flex gap-3 text-xs text-muted-foreground nums">
                {formatDateTime(n.created_at)}
                {n.case_id ? (
                  <Link
                    href={`/poradce/pripad/${n.case_id}`}
                    className="font-semibold text-primary underline underline-offset-2"
                  >
                    Otevřít
                  </Link>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-t border-border p-3 text-sm text-muted-foreground">
          Upozornění na nové případy, doplněné dokumenty a termíny úkolů se objeví tady i v e-mailu.
        </p>
      )}
    </details>
  );
}
