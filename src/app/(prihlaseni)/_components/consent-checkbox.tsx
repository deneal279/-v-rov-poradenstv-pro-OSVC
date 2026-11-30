"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/** Nativní checkbox (funguje i bez JS), nikdy předzaškrtnutý. Text verze je rozbalitelný. */
export function ConsentCheckbox({
  name,
  label,
  version,
  body,
  required,
  error,
}: {
  name: string;
  label: React.ReactNode;
  version: number;
  body: string;
  required?: boolean;
  error?: string;
}) {
  const id = React.useId();
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-start gap-3">
        <input
          id={id}
          name={name}
          type="checkbox"
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn(
            "mt-0.5 size-5 shrink-0 cursor-pointer appearance-auto rounded-sm accent-[var(--color-primary)]",
            error && "outline-2 outline-error-700",
          )}
        />
        <div className="flex flex-col gap-1 text-[0.9375rem] leading-6">
          <label htmlFor={id} className="cursor-pointer text-foreground">
            {label}
          </label>
          <details className="text-sm text-muted-foreground">
            <summary className="w-fit cursor-pointer font-medium text-primary underline underline-offset-2">
              Celé znění (verze {version})
            </summary>
            <p className="mt-1 leading-6">{body}</p>
          </details>
        </div>
      </div>
      {error ? (
        <p id={`${id}-error`} className="pl-8 text-sm font-medium text-error-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
