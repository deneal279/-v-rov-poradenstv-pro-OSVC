"use client";

import * as React from "react";
import { CircleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { Label } from "./label";

type FieldContextValue = {
  id: string;
  hintId: string;
  errorId: string;
  hasHint: boolean;
  invalid: boolean;
  required: boolean;
};

const FieldContext = React.createContext<FieldContextValue | null>(null);

/** Vrátí atributy, které má input dostat (id, aria-describedby, aria-invalid). */
export function useFieldControl(props: { id?: string; "aria-describedby"?: string }) {
  const field = React.useContext(FieldContext);
  if (!field) return { id: props.id, "aria-describedby": props["aria-describedby"] };
  const describedBy = [
    props["aria-describedby"],
    field.hasHint ? field.hintId : null,
    field.invalid ? field.errorId : null,
  ]
    .filter(Boolean)
    .join(" ");
  return {
    id: props.id ?? field.id,
    "aria-describedby": describedBy || undefined,
    "aria-invalid": field.invalid || undefined,
    "aria-required": field.required || undefined,
  };
}

export interface FieldProps {
  label: React.ReactNode;
  /** Pomocný text pod popiskem (formát, příklad). */
  hint?: React.ReactNode;
  /** Chybová hláška – lidsky, co se stalo a jak to opravit. */
  error?: React.ReactNode;
  /** Nepovinná pole označujeme slovem, povinná jsou výchozí (méně vizuálního šumu). */
  optional?: boolean;
  /** Prvek vedle popisku, typicky InfoTooltip „Co to znamená?“. */
  labelAddon?: React.ReactNode;
  id?: string;
  className?: string;
  children: React.ReactNode;
}

export function Field({
  label,
  hint,
  error,
  optional = false,
  labelAddon,
  id,
  className,
  children,
}: FieldProps) {
  const generatedId = React.useId();
  const fieldId = id ?? `field-${generatedId}`;
  const value: FieldContextValue = {
    id: fieldId,
    hintId: `${fieldId}-hint`,
    errorId: `${fieldId}-error`,
    hasHint: Boolean(hint),
    invalid: Boolean(error),
    required: !optional,
  };

  return (
    <FieldContext.Provider value={value}>
      <div data-slot="field" className={cn("flex flex-col gap-1.5", className)}>
        <div className="flex items-center gap-1.5">
          <Label htmlFor={fieldId}>
            {label}
            {optional ? (
              <>
                {" "}
                <span className="font-normal text-muted-foreground">(nepovinné)</span>
              </>
            ) : null}
          </Label>
          {labelAddon}
        </div>
        {hint ? (
          <p id={value.hintId} className="text-sm text-muted-foreground">
            {hint}
          </p>
        ) : null}
        {children}
        {error ? (
          <p
            id={value.errorId}
            className="flex items-start gap-1.5 text-sm font-medium text-error-700"
          >
            <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span>{error}</span>
          </p>
        ) : null}
      </div>
    </FieldContext.Provider>
  );
}
