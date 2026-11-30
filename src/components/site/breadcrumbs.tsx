import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { BreadcrumbItem } from "@/lib/seo/structured-data";
import { breadcrumbLd } from "@/lib/seo/structured-data";
import { JsonLd } from "./json-ld";

/** Drobečková navigace + BreadcrumbList JSON-LD. Poslední položka = aktuální stránka. */
export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  const all = [{ name: "Úvod", path: "/" }, ...items];
  return (
    <>
      <nav aria-label="Drobečková navigace" className="text-sm">
        <ol className="flex flex-wrap items-center gap-1 text-muted-foreground">
          {all.map((item, index) => {
            const last = index === all.length - 1;
            return (
              <li key={item.path} className="flex items-center gap-1">
                {index > 0 ? <ChevronRight aria-hidden className="size-3.5 shrink-0" /> : null}
                {last ? (
                  <span aria-current="page" className="font-medium text-neutral-700">
                    {item.name}
                  </span>
                ) : (
                  <Link href={item.path} className="rounded-xs hover:text-primary hover:underline">
                    {item.name}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
      <JsonLd data={breadcrumbLd(all)} />
    </>
  );
}
