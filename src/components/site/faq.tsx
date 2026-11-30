import { ChevronDown } from "lucide-react";
import type { FaqItem } from "@/lib/seo/structured-data";

/** FAQ jako nativní <details> – funguje bez JavaScriptu, z klávesnice i se čtečkou. */
export function Faq({ items }: { items: FaqItem[] }) {
  return (
    <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
      {items.map((item) => (
        <details key={item.question} className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-left text-[1.0625rem] font-semibold text-foreground hover:bg-neutral-50 [&::-webkit-details-marker]:hidden">
            {item.question}
            <ChevronDown
              aria-hidden
              className="size-5 shrink-0 text-muted-foreground transition-transform duration-(--duration-base) group-open:rotate-180"
            />
          </summary>
          <p className="px-5 pb-5 text-[0.9375rem] leading-7 text-neutral-700">{item.answer}</p>
        </details>
      ))}
    </div>
  );
}
