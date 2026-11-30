"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useFieldControl } from "./field";

export const inputBaseClasses = cn(
  "h-11 w-full min-w-0 rounded-md border border-input bg-surface px-3.5 text-base text-foreground shadow-xs",
  "placeholder:text-subtle-foreground",
  "transition-[border-color,box-shadow] duration-(--duration-fast) ease-(--ease-standard)",
  "hover:border-neutral-500",
  "focus-visible:border-ring focus-visible:shadow-(--shadow-focus) focus-visible:outline-none",
  "aria-invalid:border-error-700 aria-invalid:focus-visible:shadow-[0_0_0_3px_rgb(179_38_30/0.25)]",
  "disabled:cursor-not-allowed disabled:border-neutral-300 disabled:bg-neutral-100 disabled:text-neutral-500",
);

export interface InputProps extends React.ComponentProps<"input"> {
  /** Obsah na začátku pole (ikona). */
  startAdornment?: React.ReactNode;
  /** Obsah na konci pole (jednotka „Kč“, ikona stavu). */
  endAdornment?: React.ReactNode;
  /** Třída obalu (pro šířku pole s doplňky). */
  wrapperClassName?: string;
}

export function Input({
  className,
  startAdornment,
  endAdornment,
  wrapperClassName,
  type = "text",
  ...props
}: InputProps) {
  const control = useFieldControl(props);
  const input = (
    <input
      data-slot="input"
      type={type}
      className={cn(
        inputBaseClasses,
        "read-only:bg-neutral-50",
        startAdornment ? "pl-10" : null,
        endAdornment ? "pr-12" : null,
        className,
      )}
      {...props}
      {...control}
    />
  );

  if (!startAdornment && !endAdornment) return input;

  return (
    <div className={cn("relative", wrapperClassName)}>
      {startAdornment ? (
        <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-muted-foreground [&_svg]:size-4">
          {startAdornment}
        </span>
      ) : null}
      {input}
      {endAdornment ? (
        <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-sm font-medium text-muted-foreground [&_svg]:size-4">
          {endAdornment}
        </span>
      ) : null}
    </div>
  );
}
