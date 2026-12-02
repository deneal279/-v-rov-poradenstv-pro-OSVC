import { readFileSync } from "node:fs";
import { join } from "node:path";
import Link from "next/link";
import { ArrowRight, CalendarDays, Clock } from "lucide-react";
import { getArticle } from "@/content/clanky";
import { formatDate } from "@/lib/format";
import { pageMetadata } from "@/lib/seo/metadata";
import { articleLd, howToLd } from "@/lib/seo/structured-data";
import { Breadcrumbs } from "./breadcrumbs";
import { CalculatorCta } from "./calculator-cta";
import { JsonLd } from "./json-ld";

/** Odhad doby čtení z MDX (cca 200 slov za minutu). */
export function articleWordCount(slug: string) {
  const raw = readFileSync(join(process.cwd(), "src/content/clanky", `${slug}.mdx`), "utf8");
  const text = raw
    .replace(/<[^>]+>/g, " ")
    .replace(/[#*_|>\-[\]()`]/g, " ")
    .trim();
  return text.split(/\s+/).filter((word) => /\p{L}/u.test(word)).length;
}

export function articleMetadata(slug: string) {
  const article = getArticle(slug);
  return pageMetadata({
    title: article.seoTitle,
    description: article.description,
    path: `/${slug}`,
    type: "article",
    publishedTime: article.published,
    modifiedTime: article.modified,
  });
}

export function ArticlePage({ slug, children }: { slug: string; children: React.ReactNode }) {
  const article = getArticle(slug);
  const minutes = Math.max(1, Math.round(articleWordCount(slug) / 200));
  const related = article.related.map(getArticle);
  const path = `/${slug}`;

  return (
    <article className="pb-16">
      <JsonLd
        data={[
          articleLd({
            title: article.title,
            description: article.description,
            path,
            published: article.published,
            modified: article.modified,
          }),
          ...(article.howTo
            ? [howToLd({ ...article.howTo, description: article.description })]
            : []),
        ]}
      />
      <header className="border-b border-border bg-surface">
        <div className="container-page flex max-w-3xl flex-col gap-5 py-8 sm:py-12 lg:max-w-4xl">
          <Breadcrumbs
            items={[
              { name: "Průvodci", path: "/clanky" },
              { name: article.navLabel, path },
            ]}
          />
          <h1 className="text-3xl font-extrabold tracking-display text-foreground sm:text-[2.75rem] sm:leading-[3.25rem]">
            {article.title}
          </h1>
          <p className="text-lg leading-8 text-neutral-700">{article.perex}</p>
          <p className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays aria-hidden className="size-4" />
              Aktualizováno <time dateTime={article.modified}>{formatDate(article.modified)}</time>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock aria-hidden className="size-4" />
              {minutes} min čtení
            </span>
          </p>
        </div>
      </header>

      <div className="container-page max-w-3xl py-4 lg:max-w-4xl">
        <div className="max-w-[68ch]">{children}</div>
        <CalculatorCta className="mt-12" />

        <section aria-labelledby="souvisejici" className="mt-14">
          <h2 id="souvisejici" className="text-xl font-bold tracking-heading text-foreground">
            Mohlo by vás zajímat
          </h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-3">
            {related.map((item) => (
              <li key={item.slug}>
                <Link
                  href={`/${item.slug}`}
                  className="group flex h-full flex-col justify-between gap-3 rounded-lg border border-border bg-surface p-4 shadow-xs transition-colors hover:border-petrol-300"
                >
                  <span className="leading-6 font-semibold text-foreground group-hover:text-primary">
                    {item.title}
                  </span>
                  <span className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
                    Číst <ArrowRight aria-hidden className="size-4" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </article>
  );
}
