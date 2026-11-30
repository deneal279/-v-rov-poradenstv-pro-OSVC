"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useFieldControl } from "./field";

/** Víceřádkové pole napojené na Field (popisek, nápověda, chyba). */
export function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  const control = useFieldControl(props);
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "min-h-24 w-full rounded-md border border-input bg-surface px-3.5 py-2.5 text-base text-foreground shadow-xs",
        "placeholder:text-subtle-foreground hover:border-neutral-500",
        "focus-visible:border-ring focus-visible:shadow-(--shadow-focus) focus-visible:outline-none",
        "disabled:cursor-not-allowed disabled:bg-neutral-100 aria-invalid:border-error-700",
        className,
      )}
      {...props}
      {...control}
    />
  );
}
