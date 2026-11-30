"use client";

import * as React from "react";
import {
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  sortFn_text,
  tableFeatures,
  useTable,
  type ColumnDef,
  type RowData,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Skeleton } from "./skeleton";

export const dataTableFeatures = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    basic: sortFn_basic,
    datetime: sortFn_datetime,
    text: sortFn_text,
  },
});

export type DataTableFeatures = typeof dataTableFeatures;

/** Pomocník pro definici sloupců se správnými typy. */
export function createDataTableColumns<TData extends RowData>() {
  return createColumnHelper<DataTableFeatures, TData>();
}

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TFeatures, TData, TValue> {
    /** Zarovnat vpravo (částky, čísla). */
    numeric?: boolean;
    /** Skrýt na menších displejích. */
    hideBelow?: "md" | "lg";
  }
}

export interface DataTableProps<TData extends RowData> {
  columns: ColumnDef<DataTableFeatures, TData, any>[]; // eslint-disable-line @typescript-eslint/no-explicit-any
  data: TData[];
  /** Přístupný popis tabulky. */
  caption: string;
  loading?: boolean;
  /** Obsah při prázdných datech (EmptyState). */
  empty?: React.ReactNode;
  initialSorting?: SortingState;
  onRowClick?: (row: TData) => void;
  /** Na mobilu se místo tabulky zobrazí karty. */
  renderMobileCard?: (row: TData) => React.ReactNode;
  getRowId?: (row: TData) => string;
  className?: string;
}

const sortLabels = {
  asc: "seřazeno vzestupně",
  desc: "seřazeno sestupně",
} as const;

export function DataTable<TData extends RowData>({
  columns,
  data,
  caption,
  loading = false,
  empty,
  initialSorting = [],
  onRowClick,
  renderMobileCard,
  getRowId,
  className,
}: DataTableProps<TData>) {
  const [sorting, setSorting] = React.useState<SortingState>(initialSorting);
  const table = useTable({
    features: dataTableFeatures,
    columns,
    data,
    state: { sorting },
    onSortingChange: setSorting,
    getRowId: getRowId ? (row) => getRowId(row) : undefined,
  });

  const rows = table.getRowModel().rows;
  const hideClass = (hide?: "md" | "lg") =>
    hide === "md" ? "hidden md:table-cell" : hide === "lg" ? "hidden lg:table-cell" : undefined;

  if (!loading && rows.length === 0 && empty) {
    return <div className={className}>{empty}</div>;
  }

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {renderMobileCard ? (
        <ul aria-label={caption} className="flex flex-col gap-2 md:hidden">
          {loading
            ? Array.from({ length: 3 }, (_, i) => (
                <li key={i} className="rounded-lg border border-border bg-surface p-4">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="mt-3 h-3.5 w-1/2" />
                </li>
              ))
            : rows.map((row) => <li key={row.id}>{renderMobileCard(row.original)}</li>)}
        </ul>
      ) : null}

      <div
        className={cn(
          "overflow-x-auto rounded-lg border border-border bg-surface shadow-xs",
          renderMobileCard && "hidden md:block",
        )}
      >
        <table className="w-full border-collapse text-sm" aria-busy={loading || undefined}>
          <caption className="sr-only">
            {caption}
            {loading ? " – načítáme" : null}
          </caption>
          <thead className="bg-neutral-50">
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id} className="border-b border-border">
                {group.headers.map((header) => {
                  const column = header.column;
                  const meta = column.columnDef.meta;
                  const sorted = column.getIsSorted();
                  const canSort = column.getCanSort();
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={
                        sorted === "asc"
                          ? "ascending"
                          : sorted === "desc"
                            ? "descending"
                            : undefined
                      }
                      className={cn(
                        "h-11 px-4 text-left text-xs font-semibold tracking-wide whitespace-nowrap text-muted-foreground uppercase",
                        meta?.numeric && "text-right",
                        hideClass(meta?.hideBelow),
                      )}
                    >
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={column.getToggleSortingHandler()}
                          className={cn(
                            "-mx-1.5 inline-flex items-center gap-1 rounded-sm px-1.5 py-1 uppercase hover:text-foreground",
                            meta?.numeric && "flex-row-reverse",
                          )}
                        >
                          <table.FlexRender header={header} />
                          {sorted === "asc" ? (
                            <ArrowUp aria-hidden className="size-3.5" />
                          ) : sorted === "desc" ? (
                            <ArrowDown aria-hidden className="size-3.5" />
                          ) : (
                            <ArrowUpDown aria-hidden className="size-3.5 opacity-50" />
                          )}
                          {sorted ? <span className="sr-only">, {sortLabels[sorted]}</span> : null}
                        </button>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {loading
              ? Array.from({ length: 5 }, (_, i) => (
                  <tr key={i} className="border-b border-border last:border-0">
                    {table.getAllLeafColumns().map((column) => (
                      <td
                        key={column.id}
                        className={cn("px-4 py-3.5", hideClass(column.columnDef.meta?.hideBelow))}
                      >
                        <Skeleton className="h-4 w-full max-w-40" />
                      </td>
                    ))}
                  </tr>
                ))
              : rows.map((row) => (
                  <tr
                    key={row.id}
                    onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                    className={cn(
                      "border-b border-border transition-colors duration-(--duration-fast) last:border-0",
                      onRowClick && "cursor-pointer hover:bg-neutral-50",
                    )}
                  >
                    {row.getAllCells().map((cell) => {
                      const meta = cell.column.columnDef.meta;
                      return (
                        <td
                          key={cell.id}
                          className={cn(
                            "px-4 py-3.5 align-middle text-foreground",
                            meta?.numeric && "text-right nums",
                            hideClass(meta?.hideBelow),
                          )}
                        >
                          <table.FlexRender cell={cell} />
                        </td>
                      );
                    })}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
