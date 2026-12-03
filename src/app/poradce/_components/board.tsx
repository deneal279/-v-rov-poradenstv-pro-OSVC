"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlarmClock, Columns3, Search, ShieldAlert, Table2 } from "lucide-react";
import {
  KANBAN_COLUMNS,
  columnOf,
  filterCases,
  overdue,
  sortForAttention,
  type BoardCase,
  type BoardFilter,
  type ColumnId,
} from "@/lib/advisor/board";
import { formatCzk, formatDate } from "@/lib/format";
import { purposeLabels, type LoanPurpose } from "@/lib/scoring/config";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CaseStatusBadge, type CaseStatus } from "@/components/ui/case-status-badge";
import { createDataTableColumns, DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { ShortcutsHelp, ThemeToggle, useHotkeys } from "@/components/app/advisor-tools";

type View = "kanban" | "tabulka";

function Waiting({ c, now }: { c: BoardCase; now: Date }) {
  const o = overdue(c.status, c.status_since, now);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs nums",
        o.overdue ? "font-semibold text-error-700" : "text-muted-foreground",
      )}
    >
      {o.overdue ? <AlarmClock aria-hidden className="size-3.5" /> : null}
      {o.days === 0 ? "dnes" : `${o.days} ${o.days === 1 ? "den" : o.days < 5 ? "dny" : "dní"}`}
      {o.overdue ? <span className="sr-only"> – čeká déle než {o.limit} dní</span> : null}
    </span>
  );
}

function Card({ c, now }: { c: BoardCase; now: Date }) {
  const o = overdue(c.status, c.status_since, now);
  return (
    <Link
      href={`/poradce/pripad/${c.id}`}
      data-case={c.company_name}
      className={cn(
        "flex flex-col gap-2 rounded-lg border bg-surface p-3 shadow-xs transition-colors hover:border-border-strong focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none",
        o.overdue || c.overdue_tasks ? "border-error-200" : "border-border",
        c.consumer_flag && "border-warning-200",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-semibold text-foreground">{c.company_name}</span>
        {c.score !== null ? (
          <span className="shrink-0 text-sm font-semibold text-foreground nums">{c.score}/100</span>
        ) : null}
      </div>
      <span className="text-xs text-muted-foreground">
        {c.purpose_category ? purposeLabels[c.purpose_category as LoanPurpose] : "Účel neuveden"}
        {c.requested_amount ? ` · ${formatCzk(c.requested_amount)}` : ""}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        <CaseStatusBadge status={c.status as CaseStatus} />
        {c.consumer_flag ? (
          <Badge tone="warning">
            <ShieldAlert aria-hidden />
            Spotřebitelský účel?
          </Badge>
        ) : null}
        {c.overdue_tasks ? (
          <Badge tone="error">Úkol po termínu</Badge>
        ) : c.open_tasks ? (
          <Badge tone="neutral">{c.open_tasks} úkoly</Badge>
        ) : null}
        <span className="ml-auto">
          <Waiting c={c} now={now} />
        </span>
      </div>
    </Link>
  );
}

const col = createDataTableColumns<BoardCase>();

export function Board({
  cases,
  nowIso,
  initialView,
}: {
  cases: BoardCase[];
  nowIso: string;
  initialView: View;
}) {
  const router = useRouter();
  const now = React.useMemo(() => new Date(nowIso), [nowIso]);
  const [view, setView] = React.useState<View>(initialView);
  const [filter, setFilter] = React.useState<BoardFilter>({ column: "vse" });
  const searchRef = React.useRef<HTMLInputElement>(null);
  const filtered = sortForAttention(filterCases(cases, filter, now), now);
  const overdueCount = cases.filter(
    (c) =>
      c.status !== "uzavreno" &&
      (overdue(c.status, c.status_since, now).overdue || c.overdue_tasks),
  ).length;

  const switchView = React.useCallback(
    (v: View) => {
      setView(v);
      router.replace(v === "tabulka" ? "/poradce?zobrazeni=tabulka" : "/poradce", {
        scroll: false,
      });
    },
    [router],
  );
  useHotkeys({
    "/": () => searchRef.current?.focus(),
    v: () => switchView(view === "kanban" ? "tabulka" : "kanban"),
    o: () => setFilter((f) => ({ ...f, overdueOnly: !f.overdueOnly })),
  });

  const columns = React.useMemo(
    () =>
      col.columns([
        col.accessor("company_name", {
          header: "Firma",
          cell: (info) => (
            <Link
              href={`/poradce/pripad/${info.row.original.id}`}
              className="flex flex-col font-semibold text-primary underline-offset-2 hover:underline"
            >
              {info.getValue()}
              <span className="text-xs font-normal text-muted-foreground nums">
                IČO {info.row.original.ico}
              </span>
            </Link>
          ),
        }),
        col.accessor("status", {
          header: "Stav",
          enableSorting: false,
          cell: (info) => <CaseStatusBadge status={info.getValue() as CaseStatus} />,
        }),
        col.accessor("requested_amount", {
          header: "Požadavek",
          meta: { numeric: true },
          cell: (info) => (info.getValue() ? formatCzk(info.getValue()!) : "—"),
        }),
        col.accessor("score", {
          header: "Skóre",
          meta: { numeric: true, hideBelow: "md" },
          cell: (info) => info.getValue() ?? "—",
        }),
        col.accessor("status_since", {
          header: "Ve stavu",
          meta: { numeric: true },
          cell: (info) => <Waiting c={info.row.original} now={now} />,
        }),
        col.accessor("open_tasks", {
          header: "Úkoly",
          meta: { numeric: true, hideBelow: "lg" },
          cell: (info) =>
            info.row.original.overdue_tasks ? (
              <Badge tone="error">{info.row.original.overdue_tasks} po termínu</Badge>
            ) : (
              info.getValue() || "—"
            ),
        }),
      ]),
    [now],
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <label htmlFor="hledat" className="sr-only">
            Hledat firmu nebo IČO
          </label>
          <input
            id="hledat"
            ref={searchRef}
            type="search"
            placeholder="Hledat firmu nebo IČO  ( / )"
            aria-keyshortcuts="/"
            value={filter.q ?? ""}
            onChange={(e) => setFilter((f) => ({ ...f, q: e.target.value }))}
            className="h-10 w-full rounded-md border border-border-strong bg-surface pr-3 pl-9 text-sm text-foreground placeholder:text-neutral-500 focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="sloupec" className="sr-only">
            Fáze
          </label>
          <select
            id="sloupec"
            value={filter.column ?? "vse"}
            onChange={(e) =>
              setFilter((f) => ({ ...f, column: e.target.value as BoardFilter["column"] }))
            }
            className="h-10 min-w-0 flex-1 rounded-md border border-border-strong bg-surface px-2 text-sm text-foreground sm:flex-none"
          >
            <option value="vse">Všechny otevřené</option>
            {KANBAN_COLUMNS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
            <option value="uzavreno">Uzavřené</option>
          </select>
          <label htmlFor="ucel" className="sr-only">
            Účel
          </label>
          <select
            id="ucel"
            value={filter.purpose ?? ""}
            onChange={(e) => setFilter((f) => ({ ...f, purpose: e.target.value || undefined }))}
            className="h-10 min-w-0 flex-1 rounded-md border border-border-strong bg-surface px-2 text-sm text-foreground sm:flex-none"
          >
            <option value="">Každý účel</option>
            {Object.entries(purposeLabels)
              .filter(([k]) => k !== "osobni")
              .map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
          </select>
          <Button
            size="sm"
            variant={filter.overdueOnly ? "primary" : "secondary"}
            aria-pressed={!!filter.overdueOnly}
            onClick={() => setFilter((f) => ({ ...f, overdueOnly: !f.overdueOnly }))}
            aria-keyshortcuts="o"
          >
            <AlarmClock aria-hidden />
            Po lhůtě ({overdueCount})
          </Button>
          <div
            role="group"
            aria-label="Zobrazení"
            className="flex rounded-md border border-border-strong p-0.5"
          >
            <Button
              size="sm"
              variant={view === "kanban" ? "soft" : "ghost"}
              aria-pressed={view === "kanban"}
              onClick={() => switchView("kanban")}
            >
              <Columns3 aria-hidden />
              Kanban
            </Button>
            <Button
              size="sm"
              variant={view === "tabulka" ? "soft" : "ghost"}
              aria-pressed={view === "tabulka"}
              onClick={() => switchView("tabulka")}
            >
              <Table2 aria-hidden />
              Tabulka
            </Button>
          </div>
          {/* Klávesové zkratky dávají smysl jen s klávesnicí – na dotykovém mobilu je neukazujeme. */}
          <span className="hidden md:contents">
            <ShortcutsHelp
              shortcuts={[
                ["/", "Hledat"],
                ["v", "Přepnout kanban / tabulka"],
                ["o", "Jen případy po lhůtě"],
                ["d", "Tmavý / světlý režim"],
                ["?", "Tato nápověda"],
              ]}
            />
          </span>
          <ThemeToggle />
        </div>
      </div>
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {filtered.length}{" "}
        {filtered.length === 1
          ? "případ"
          : filtered.length < 5 && filtered.length > 0
            ? "případy"
            : "případů"}{" "}
        · seřazeno: nejdřív co vyžaduje pozornost
      </p>

      {cases.length === 0 ? (
        <EmptyState
          icon={Columns3}
          title="Zatím nemáte žádný případ"
          description="Jakmile vám někdo případ přidělí, objeví se tady a dostanete e-mail."
        />
      ) : view === "kanban" ? (
        <div
          className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0"
          tabIndex={0}
          role="region"
          aria-label="Kanban případů"
        >
          {KANBAN_COLUMNS.filter(
            (c) => filter.column === "vse" || !filter.column || filter.column === c.id,
          ).map((column) => {
            const items = filtered.filter((c) => columnOf(c.status) === column.id);
            return (
              <section
                key={column.id}
                aria-labelledby={`sloupec-${column.id}`}
                className="flex w-72 shrink-0 snap-start flex-col gap-2 rounded-lg bg-surface-sunken p-2 lg:w-auto"
                data-column={column.id as ColumnId}
              >
                <h2
                  id={`sloupec-${column.id}`}
                  className="flex items-center justify-between px-1 pt-1 text-sm font-bold text-foreground"
                >
                  {column.label}
                  <span className="rounded-full bg-surface px-2 text-xs text-muted-foreground nums">
                    {items.length}
                  </span>
                </h2>
                {items.length ? (
                  items.map((c) => <Card key={c.id} c={c} now={now} />)
                ) : (
                  <p className="px-1 py-4 text-center text-xs text-muted-foreground">Nic</p>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <DataTable
          caption="Případy poradce"
          columns={columns}
          data={filtered}
          getRowId={(r) => r.id}
          renderMobileCard={(c) => <Card c={c} now={now} />}
          empty={
            <p className="p-6 text-center text-sm text-muted-foreground">
              Filtru neodpovídá žádný případ.
            </p>
          }
        />
      )}
      <p className="text-xs text-muted-foreground">
        Zvýrazněné případy čekají ve stavu déle, než je lhůta (Nový 2 dny, Kontrola 5, Doplnění 7,
        Podáno 14). Data k {formatDate(nowIso)}.
      </p>
    </div>
  );
}
