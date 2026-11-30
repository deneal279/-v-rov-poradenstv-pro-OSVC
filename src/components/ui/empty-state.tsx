import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface EmptyStateProps {
  icon: LucideIcon;
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Jedno hlavní tlačítko (+ případně odkaz). */
  action?: React.ReactNode;
  size?: "md" | "sm";
  className?: string;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  size = "md",
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center rounded-lg border border-dashed border-border-strong bg-surface text-center",
        size === "md" ? "gap-3 px-6 py-12" : "gap-2 px-4 py-8",
        className,
      )}
    >
      <span
        className={cn(
          "grid place-items-center rounded-full bg-primary-soft text-primary",
          size === "md" ? "size-12" : "size-10",
        )}
      >
        <Icon aria-hidden className={size === "md" ? "size-6" : "size-5"} />
      </span>
      <div className="flex max-w-sm flex-col gap-1">
        <p className={cn("font-bold text-foreground", size === "md" ? "text-lg" : "text-base")}>
          {title}
        </p>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {action ? <div className="mt-2 flex flex-wrap justify-center gap-2">{action}</div> : null}
    </div>
  );
}
