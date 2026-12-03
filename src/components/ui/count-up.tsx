"use client";

import * as React from "react";

/**
 * Číslo, které po načtení „naběhne“ od nuly k cílové hodnotě (souběžně s kruhem skóre).
 * Server i čtečka vidí rovnou konečnou hodnotu; při prefers-reduced-motion se neanimuje.
 */
export function CountUp({ value, durationMs = 900 }: { value: number; durationMs?: number }) {
  const [shown, setShown] = React.useState(value);

  React.useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let start: number | null = null;
    const tick = (now: number) => {
      start ??= now;
      const t = Math.min(1, (now - start) / durationMs);
      // ease-out: rychlý rozjezd, jemné dojetí
      setShown(Math.round(value * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, durationMs]);

  return <>{shown}</>;
}
