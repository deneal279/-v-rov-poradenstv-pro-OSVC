import { Check, Circle, FileText, ScanText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { MoneyValue } from "@/components/ui/money-value";
import { ProgressRing } from "@/components/ui/progress-ring";

/**
 * Vizuál produktu v hero: skutečné komponenty aplikace (ne obrázek, ne stock foto).
 * Ukázková data, viditelně označená.
 */
export function ProductPreview() {
  return (
    <figure className="relative mx-auto w-full max-w-md min-w-0 lg:max-w-none">
      <div
        aria-hidden
        className="absolute -inset-x-6 -top-10 -bottom-6 -z-10 rounded-[2rem] bg-[radial-gradient(60%_60%_at_70%_30%,var(--color-petrol-100),transparent)]"
      />
      <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-lg">
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
          <p className="text-sm font-semibold text-foreground">Výsledek připravenosti</p>
          <Badge tone="outline">Ukázka</Badge>
        </div>
        <div className="flex flex-col gap-5 p-4 pb-10 sm:p-5 sm:pb-10">
          <div className="flex items-center gap-4 sm:gap-5">
            <ProgressRing value={78} size={96} strokeWidth={9} className="sm:hidden" />
            <ProgressRing
              value={78}
              size={112}
              strokeWidth={10}
              className="hidden sm:inline-flex"
            />
            <div className="flex min-w-0 flex-col gap-1">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Orientační rozpětí
              </p>
              <MoneyValue
                min={1_800_000}
                max={2_600_000}
                size="lg"
                className="text-xl leading-7 sm:text-2xl sm:leading-8"
              />
              <div className="mt-1 flex flex-wrap gap-1.5">
                <Badge tone="primary">Investiční úvěr</Badge>
                <Badge tone="neutral">Leasing</Badge>
              </div>
            </div>
          </div>
          <div className="rounded-lg bg-surface-muted p-4">
            <p className="text-sm font-semibold text-foreground">Co ještě chybí</p>
            <ul className="mt-2 flex flex-col gap-2 text-sm text-neutral-700">
              <li className="flex items-start gap-2">
                <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success-700" />
                Daňová přiznání 2024 a 2025
              </li>
              <li className="flex items-start gap-2">
                <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success-700" />
                Výpisy z účtu za 6 měsíců
              </li>
              <li className="flex items-start gap-2">
                <Circle aria-hidden className="mt-0.5 size-4 shrink-0 text-neutral-400" />
                Potvrzení o bezdlužnosti
              </li>
            </ul>
          </div>
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <FileText aria-hidden className="mt-0.5 size-3.5 shrink-0" />
            Tržby 14 820 000 Kč – z dokumentu: Výkaz zisku a ztráty 2025
          </p>
        </div>
      </div>
      <div
        aria-hidden
        className="absolute -bottom-6 left-4 flex items-center gap-3 rounded-lg border border-border bg-surface/95 py-2.5 pr-4 pl-2.5 shadow-lg backdrop-blur motion-safe:animate-[toast-in_600ms_var(--ease-standard)_400ms_both] sm:-left-6"
      >
        <span className="grid size-9 place-items-center rounded-md bg-success-50 text-success-700">
          <ScanText className="size-5" />
        </span>
        <span className="flex flex-col">
          <span className="text-sm leading-5 font-semibold text-foreground">
            Výpis z účtu přečten
          </span>
          <span className="text-xs leading-4 text-muted-foreground">
            12 hodnot · zkontrolujte je
          </span>
        </span>
      </div>
      <figcaption className="sr-only">
        Ukázka výsledku: skóre připravenosti 78 ze 100, orientační rozpětí úvěru 1 800 000 až 2 600
        000 Kč a seznam chybějících podkladů.
      </figcaption>
    </figure>
  );
}
