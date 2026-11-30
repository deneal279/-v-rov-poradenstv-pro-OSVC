"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useFieldControl } from "./field";
import { inputBaseClasses } from "./input";

/** Nativní select (žádný JS navíc, nejlepší na mobilu). Napojí se na Field (popisek, chyba). */
export function NativeSelect({ className, children, ...props }: React.ComponentProps<"select">) {
  const control = useFieldControl(props);
  return (
    <div className="relative">
      <select
        className={cn(inputBaseClasses, "appearance-none pr-10", className)}
        {...props}
        {...control}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted-foreground"
      />
    </div>
  );
}
