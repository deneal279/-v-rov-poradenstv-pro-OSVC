import * as React from "react";
import { cn } from "@/lib/utils";
import { Card } from "./card";
import { Skeleton } from "./skeleton";
import { SourceBadge, type SourceBadgeProps } from "./source-badge";

export interface StatCardProps {
  label: React.ReactNode;
  value?: React.ReactNode;
  /** Krátké vysvětlení hodnoty nebo srovnání („banky obvykle chtějí aspoň 1,2“). */
  hint?: React.ReactNode;
  /** Odkud hodnota pochází (princip 4: každé číslo má zdroj). */
  source?: SourceBadgeProps;
  /** InfoTooltip vedle popisku. */
  info?: React.ReactNode;
  /** Stav vůči doporučení – jemná barevná linka vlevo + text v `hint`. */
  status?: "good" | "attention" | "neutral";
  loading?: boolean;
  className?: string;
}

const statusBar = {
  good: "before:bg-success-500",
  attention: "before:bg-warning-500",
  neutral: "before:bg-transparent",
} as const;

export function StatCard({
  label,
  value,
  hint,
  source,
  info,
  status = "neutral",
  loading = false,
  className,
}: StatCardProps) {
  return (
    <Card
      className={cn(
        "relative flex flex-col gap-2 overflow-hidden p-4 sm:p-5",
        "before:absolute before:inset-y-0 before:left-0 before:w-1",
        statusBar[status],
        className,
      )}
      aria-busy={loading || undefined}
    >
      <div className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
        <span>{label}</span>
        {info}
      </div>
      {loading ? (
        <>
          <span className="sr-only">Načítáme hodnotu…</span>
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-3.5 w-1/2" />
        </>
      ) : (
        <>
          <div className="text-2xl font-bold tracking-heading text-foreground nums">{value}</div>
          {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
          {source ? <SourceBadge {...source} /> : null}
        </>
      )}
    </Card>
  );
}
