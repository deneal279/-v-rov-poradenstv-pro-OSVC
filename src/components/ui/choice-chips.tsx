"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export type ChoiceOption<T extends string> = { value: T; label: string };

/**
 * Krátká volba z 2–4 možností jako „čipy“ (radio skupina). Rychlejší než rozbalovací seznam
 * a všechny možnosti jsou vidět. Ovládá se šipkami jako běžná radio skupina.
 */
export function ChoiceChips<T extends string>({
  name,
  legend,
  hint,
  options,
  value,
  onChange,
}: {
  name: string;
  legend: React.ReactNode;
  hint?: string;
  options: ChoiceOption<T | "">[];
  value: T | "";
  onChange: (value: T | "") => void;
}) {
  const hintId = React.useId();
  return (
    <fieldset aria-describedby={hint ? hintId : undefined} className="flex flex-col gap-2">
      <legend className="text-[0.9375rem] font-semibold text-foreground">{legend}</legend>
      {hint ? (
        <p id={hintId} className="-mt-1 text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              "cursor-pointer rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors",
              "border-border bg-surface text-neutral-700 hover:border-petrol-300 hover:bg-petrol-50",
              "has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground",
              "has-focus-visible:ring-4 has-focus-visible:ring-petrol-200",
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value || "nic"}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
