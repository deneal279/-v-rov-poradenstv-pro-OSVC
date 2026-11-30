"use client";

import * as React from "react";
import { CircleCheck } from "lucide-react";
import { isValidIco, normalizeIcoInput } from "@/lib/ico";
import { Input, type InputProps } from "./input";

export interface IcoInputProps extends Omit<
  InputProps,
  "value" | "defaultValue" | "onChange" | "type" | "maxLength"
> {
  value: string;
  /** Vrací jen číslice (max. 8). */
  onValueChange: (value: string) => void;
}

/**
 * Pole pro IČO: přijímá jen číslice, při vložení odstraní mezery a „CZ“,
 * po zadání platného IČO ukáže potvrzení.
 */
export function IcoInput({ value, onValueChange, ...props }: IcoInputProps) {
  const valid = value.length === 8 && isValidIco(value);
  return (
    <Input
      inputMode="numeric"
      autoComplete="off"
      spellCheck={false}
      placeholder="např. 27082440"
      maxLength={14}
      value={value}
      onChange={(event) => onValueChange(normalizeIcoInput(event.target.value))}
      className="tracking-wide nums"
      endAdornment={
        valid ? (
          <span className="flex items-center gap-1 text-success-700">
            <CircleCheck aria-hidden />
            <span className="sr-only">IČO je platné</span>
          </span>
        ) : null
      }
      {...props}
    />
  );
}
