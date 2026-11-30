import { cn } from "@/lib/utils";

export function ProgressBar({
  value,
  label,
  className,
}: {
  /** 0–100 */
  value: number;
  /** Přístupný název, např. „Nahrávání souboru výpis.pdf“. */
  label: string;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      aria-valuetext={`${clamped} %`}
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-neutral-100", className)}
    >
      <div
        className="h-full rounded-full bg-primary transition-[width] duration-(--duration-base) ease-(--ease-standard)"
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
