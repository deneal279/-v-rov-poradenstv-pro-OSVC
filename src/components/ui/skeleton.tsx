import * as React from "react";
import { cn } from "@/lib/utils";

/** Zástupný tvar během načítání. Sám je pro čtečky skrytý – stav ohlašuje LoadingRegion. */
export function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      aria-hidden
      data-slot="skeleton"
      className={cn(
        "animate-shimmer rounded-md bg-neutral-100 bg-[linear-gradient(90deg,transparent_0%,rgb(255_255_255/0.7)_50%,transparent_100%)] bg-size-[200%_100%]",
        className,
      )}
      {...props}
    />
  );
}

export function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div aria-hidden className={cn("flex flex-col gap-2", className)}>
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton key={index} className={cn("h-3.5", index === lines - 1 ? "w-3/5" : "w-full")} />
      ))}
    </div>
  );
}

/** Obal načítané oblasti: ohlásí čtečce, že se načítá. */
export function LoadingRegion({
  label = "Načítáme…",
  children,
  className,
}: {
  label?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}
