import Link from "next/link";
import { ArrowRight, Calculator } from "lucide-react";
import { routes } from "@/config/site";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

/** Výzva ke kalkulačce – používá se v článcích a na konci stránek. */
export function CalculatorCta({
  className,
  title = "Kolik si můžete půjčit vy?",
  text = "Zadejte 5 údajů a hned uvidíte orientační výši úvěru, skóre připravenosti a co vám chybí. Zdarma a bez registrace.",
}: {
  className?: string;
  title?: string;
  text?: string;
}) {
  return (
    <aside
      aria-label="Kalkulačka úvěru"
      className={cn(
        "flex flex-col gap-4 rounded-xl border border-petrol-200 bg-primary-soft p-6 sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      <div className="flex items-start gap-4">
        <span className="hidden size-11 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground sm:grid">
          <Calculator aria-hidden className="size-5" />
        </span>
        <div className="flex flex-col gap-1">
          <p className="text-lg font-bold text-foreground">{title}</p>
          <p className="text-[0.9375rem] leading-6 text-neutral-700">{text}</p>
        </div>
      </div>
      <Button asChild size="lg" className="shrink-0">
        <Link href={routes.calculator}>
          Spočítat zdarma <ArrowRight aria-hidden />
        </Link>
      </Button>
    </aside>
  );
}
