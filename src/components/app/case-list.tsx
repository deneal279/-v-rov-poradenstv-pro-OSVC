import { Inbox } from "lucide-react";
import { formatCzk, formatDateTime } from "@/lib/format";
import type { CaseListItem } from "@/server/services/staff";
import { CaseStatusBadge, type CaseStatus } from "@/components/ui/case-status-badge";
import { EmptyState } from "@/components/ui/empty-state";

/** Jednoduchý seznam případů (server). Na mobilu karty, od md tabulka. */
export function CaseList({
  cases,
  emptyText,
  actions,
}: {
  cases: CaseListItem[];
  emptyText: string;
  actions?: (c: CaseListItem) => React.ReactNode;
}) {
  if (cases.length === 0)
    return <EmptyState icon={Inbox} title="Žádné případy" description={emptyText} />;
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-surface shadow-xs">
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">Případy</caption>
        <thead className="bg-neutral-50 text-left text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          <tr>
            <th scope="col" className="px-4 py-3">
              Firma
            </th>
            <th scope="col" className="px-4 py-3">
              Stav
            </th>
            <th scope="col" className="hidden px-4 py-3 text-right md:table-cell">
              Požadavek
            </th>
            <th scope="col" className="hidden px-4 py-3 lg:table-cell">
              Poradce
            </th>
            <th scope="col" className="hidden px-4 py-3 lg:table-cell">
              Změna
            </th>
            {actions ? (
              <th scope="col" className="px-4 py-3">
                <span className="sr-only">Akce</span>
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {cases.map((c) => (
            <tr key={c.id} className="border-t border-border align-middle">
              <td className="px-4 py-3">
                <p className="font-semibold text-foreground">{c.company_name}</p>
                <p className="text-xs text-muted-foreground nums">IČO {c.ico}</p>
              </td>
              <td className="px-4 py-3">
                <CaseStatusBadge status={c.status as CaseStatus} />
              </td>
              <td className="hidden px-4 py-3 text-right nums md:table-cell">
                {c.requested_amount ? formatCzk(Number(c.requested_amount)) : "—"}
              </td>
              <td className="hidden px-4 py-3 lg:table-cell">
                {c.advisor_name ?? <span className="text-muted-foreground">nepřiřazen</span>}
              </td>
              <td className="hidden px-4 py-3 text-muted-foreground lg:table-cell">
                {formatDateTime(c.updated_at)}
              </td>
              {actions ? <td className="px-4 py-3">{actions(c)}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
