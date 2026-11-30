"use client";

import * as React from "react";
import { formatCzkInput, parseCzkInput } from "@/lib/format";
import { Input, type InputProps } from "./input";

export interface MoneyInputProps extends Omit<
  InputProps,
  "value" | "defaultValue" | "onChange" | "type"
> {
  value: number | null;
  onValueChange: (value: number | null) => void;
  /** Max. hodnota v Kč (výchozí 999 999 999). */
  max?: number;
}

function countDigits(text: string) {
  return text.replace(/\D/g, "").length;
}

/**
 * Pole pro částku v celých Kč. Během psaní odděluje tisíce mezerou
 * a drží kurzor na správném místě.
 */
export function MoneyInput({ value, onValueChange, max = 999_999_999, ...props }: MoneyInputProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [display, setDisplay] = React.useState(() =>
    value === null ? "" : formatCzkInput(String(value)),
  );
  const pendingCaret = React.useRef<number | null>(null);

  // Synchronizace při změně hodnoty zvenku (úprava stavu během renderu, bez efektu).
  const [syncedValue, setSyncedValue] = React.useState(value);
  if (value !== syncedValue) {
    setSyncedValue(value);
    if (parseCzkInput(display) !== value) {
      setDisplay(value === null ? "" : formatCzkInput(String(value)));
    }
  }

  React.useLayoutEffect(() => {
    const el = inputRef.current;
    if (el && pendingCaret.current !== null && document.activeElement === el) {
      el.setSelectionRange(pendingCaret.current, pendingCaret.current);
      pendingCaret.current = null;
    }
  });

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const raw = event.target.value;
    const caret = event.target.selectionStart ?? raw.length;
    const digitsBeforeCaret = countDigits(raw.slice(0, caret));
    let parsed = parseCzkInput(raw);
    if (parsed !== null && parsed > max) parsed = max;
    const formatted = parsed === null ? "" : formatCzkInput(String(parsed));

    // Najdi pozici za stejným počtem číslic.
    let position = 0;
    let seen = 0;
    while (position < formatted.length && seen < digitsBeforeCaret) {
      if (/\d/.test(formatted[position])) seen += 1;
      position += 1;
    }
    pendingCaret.current = position;
    setDisplay(formatted);
    onValueChange(parsed);
  }

  return (
    <Input
      ref={inputRef}
      inputMode="numeric"
      autoComplete="off"
      placeholder="0"
      value={display}
      onChange={handleChange}
      className="text-right nums"
      endAdornment={<span aria-hidden>Kč</span>}
      {...props}
    />
  );
}
