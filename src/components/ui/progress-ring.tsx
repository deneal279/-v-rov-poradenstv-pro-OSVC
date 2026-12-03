import * as React from "react";
import { cn } from "@/lib/utils";
import { CountUp } from "./count-up";

export type ScoreLevel = "low" | "medium" | "high";

export function scoreLevel(value: number): ScoreLevel {
  if (value >= 70) return "high";
  if (value >= 40) return "medium";
  return "low";
}

const levelMeta: Record<ScoreLevel, { stroke: string; label: string; text: string }> = {
  high: { stroke: "stroke-success-500", label: "Dobře připraveno", text: "text-success-700" },
  medium: { stroke: "stroke-petrol-500", label: "Téměř připraveno", text: "text-petrol-700" },
  low: {
    stroke: "stroke-warning-500",
    label: "Zatím chybí důležité věci",
    text: "text-warning-700",
  },
};

export interface ProgressRingProps {
  /** 0–100 */
  value: number;
  size?: number;
  strokeWidth?: number;
  /** Text pod číslem (výchozí podle úrovně). */
  caption?: string;
  className?: string;
  /** Popisek pro čtečku (výchozí „Skóre připravenosti“). */
  label?: string;
}

/**
 * Kruhový ukazatel skóre. Barva doplňuje slovní úroveň – nikdy nenese význam sama.
 * Animuje se jen při prvním vykreslení a respektuje prefers-reduced-motion (globální CSS).
 */
export function ProgressRing({
  value,
  size = 168,
  strokeWidth = 12,
  caption,
  className,
  label = "Skóre připravenosti",
}: ProgressRingProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const level = scoreLevel(clamped);
  const meta = levelMeta[level];
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - clamped / 100);

  // U malého kroužku se slovní úroveň do středu nevejde – patří pod něj.
  const compact = size < 150;
  const numberSize = Math.round(size * (compact ? 0.3 : 0.24));

  return (
    <figure className={cn("inline-flex flex-col items-center gap-2", className)}>
      <div className="relative grid place-items-center" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
          role="img"
          aria-label={`${label}: ${clamped} ze 100. ${caption ?? meta.label}.`}
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            strokeWidth={strokeWidth}
            className="stroke-neutral-100"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className={cn(
              meta.stroke,
              "animate-[ring-fill_var(--duration-slower)_var(--ease-standard)_both] transition-[stroke-dashoffset] duration-(--duration-slower) ease-(--ease-standard)",
            )}
            style={{ "--ring-from": `${circumference}px` } as React.CSSProperties}
          />
        </svg>
        <div
          aria-hidden
          className="absolute flex flex-col items-center justify-center text-center"
          style={{ inset: strokeWidth + 6 }}
        >
          <span
            className="leading-none font-extrabold tracking-display text-foreground nums"
            style={{ fontSize: numberSize }}
          >
            <CountUp value={clamped} />
            <span
              className="font-semibold text-muted-foreground"
              style={{ fontSize: Math.max(11, Math.round(numberSize * 0.38)) }}
            >
              /100
            </span>
          </span>
          {compact ? null : (
            <span className={cn("mt-1.5 text-xs leading-4 font-semibold text-balance", meta.text)}>
              {caption ?? meta.label}
            </span>
          )}
        </div>
      </div>
      {compact ? (
        <figcaption
          aria-hidden
          className={cn("text-center text-xs leading-4 font-semibold text-balance", meta.text)}
          style={{ maxWidth: size + 16 }}
        >
          {caption ?? meta.label}
        </figcaption>
      ) : null}
    </figure>
  );
}
