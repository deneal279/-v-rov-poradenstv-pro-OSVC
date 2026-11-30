"use client";

import * as React from "react";
import { Checkbox as CheckboxPrimitive } from "radix-ui";
import { Check, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

export function Checkbox({
  className,
  ...props
}: React.ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        "peer grid size-5 shrink-0 place-items-center rounded-sm border border-input bg-surface shadow-xs",
        "transition-colors duration-(--duration-fast) hover:border-neutral-600",
        "data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground",
        "data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-primary-foreground",
        "aria-invalid:border-error-700",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator className="grid place-items-center">
        {props.checked === "indeterminate" ? (
          <Minus aria-hidden className="size-3.5" strokeWidth={3} />
        ) : (
          <Check aria-hidden className="size-3.5" strokeWidth={3} />
        )}
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

export interface CheckboxFieldProps extends React.ComponentProps<typeof CheckboxPrimitive.Root> {
  label: React.ReactNode;
  description?: React.ReactNode;
  error?: React.ReactNode;
}

/** Checkbox s popiskem; celý řádek je klikací (cíl ≥ 44 px na mobilu). */
export function CheckboxField({
  label,
  description,
  error,
  id,
  className,
  ...props
}: CheckboxFieldProps) {
  const generatedId = React.useId();
  const checkboxId = id ?? `checkbox-${generatedId}`;
  const descriptionId = description ? `${checkboxId}-description` : undefined;
  const errorId = error ? `${checkboxId}-error` : undefined;
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <div className="flex items-start gap-3">
        <span className="flex min-h-6 items-center">
          <Checkbox
            id={checkboxId}
            aria-describedby={[descriptionId, errorId].filter(Boolean).join(" ") || undefined}
            aria-invalid={error ? true : undefined}
            {...props}
          />
        </span>
        <div className="flex flex-col gap-0.5">
          <label
            htmlFor={checkboxId}
            className="cursor-pointer py-0.5 text-[0.9375rem] leading-5 text-foreground peer-disabled:cursor-not-allowed"
          >
            {label}
          </label>
          {description ? (
            <p id={descriptionId} className="text-sm text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
      </div>
      {error ? (
        <p id={errorId} className="pl-8 text-sm font-medium text-error-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
