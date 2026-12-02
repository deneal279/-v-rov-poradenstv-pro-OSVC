import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { routes } from "@/config/site";
import { articles } from "@/content/clanky";
import { pageMetadata } from "@/lib/seo/metadata";
import { Breadcrumbs } from "@/components/site/breadcrumbs";
import { CalculatorCta } from "@/components/site/calculator-cta";

export const metadata = pageMetadata({
  title: "Průvodci podnikatelským úvěrem",
  description:
    "Srozumitelné průvodce k podnikatelským úvěrům: podklady pro s.r.o., úvěr pro OSVČ, provozní vs. investiční úvěr, záruka NRB a důvody zamítnutí.",
  path: routes.articles,
});

export default function ArticlesPage() {
  return (
    <div className="container-page flex max-w-4xl flex-col gap-8 py-8 sm:py-12">
      <Breadcrumbs items={[{ name: "Průvodci", path: routes.articles }]} />
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl font-extrabold tracking-display text-foreground sm:text-4xl">
          Průvodci podnikatelským úvěrem
        </h1>
        <p className="text-lg leading-8 text-neutral-700">
          Bez bankovního žargonu: co banka chce, jak počítá a jak se připravit.
        </p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2">
        {articles.map((article) => (
          <li key={article.slug}>
            <Link
              href={`/${article.slug}`}
              className="group flex h-full flex-col gap-3 rounded-xl border border-border bg-surface p-6 shadow-xs transition-colors hover:border-petrol-300"
            >
              <h2 className="text-xl font-bold tracking-heading text-foreground group-hover:text-primary">
                {article.title}
              </h2>
              <p className="text-[0.9375rem] leading-7 text-neutral-700">{article.description}</p>
              <span className="mt-auto inline-flex items-center gap-1 text-sm font-semibold text-primary">
                Číst průvodce <ArrowRight aria-hidden className="size-4" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <CalculatorCta />
    </div>
  );
}
