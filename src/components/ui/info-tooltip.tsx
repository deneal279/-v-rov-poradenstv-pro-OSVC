"use client";

import * as React from "react";
import { Popover as PopoverPrimitive } from "radix-ui";
import { CircleHelp, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface InfoTooltipProps {
  /** Vysvětlovaný pojem, např. „DSCR“. */
  term: string;
  children: React.ReactNode;
  /** Zobrazit vedle ikony i text „Co to znamená?“. */
  showLabel?: boolean;
  className?: string;
}

/**
 * „Co to znamená?“ – vysvětlení pojmu pro laiky.
 * Schválně jde o popover na kliknutí/klepnutí (ne hover tooltip): funguje na mobilu,
 * z klávesnice i se čtečkou a obsah si lze v klidu přečíst.
 */
export function InfoTooltip({ term, children, showLabel = false, className }: InfoTooltipProps) {
  return (
    <PopoverPrimitive.Root>
      <PopoverPrimitive.Trigger
        className={cn(
          "inline-flex min-h-6 min-w-6 items-center justify-center gap-1 rounded-full text-sm font-medium text-primary",
          "hover:text-primary-hover data-[state=open]:text-primary-hover",
          className,
        )}
        aria-label={showLabel ? undefined : `Co to znamená: ${term}?`}
      >
        <CircleHelp aria-hidden className="size-4" />
        {showLabel ? <span>Co to znamená?</span> : null}
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          side="top"
          align="start"
          sideOffset={8}
          collisionPadding={16}
          className={cn(
            "z-50 w-[min(22rem,calc(100vw-2rem))] rounded-lg border border-border bg-surface p-4 shadow-lg",
            "data-[state=open]:animate-scale-in",
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-bold text-foreground">{term}</p>
            <PopoverPrimitive.Close
              className="-m-1 grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-neutral-100 hover:text-foreground"
              aria-label="Zavřít vysvětlení"
            >
              <X aria-hidden className="size-4" />
            </PopoverPrimitive.Close>
          </div>
          <div className="mt-1.5 text-sm leading-6 text-neutral-700">{children}</div>
          <PopoverPrimitive.Arrow className="fill-surface" width={14} height={7} />
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
