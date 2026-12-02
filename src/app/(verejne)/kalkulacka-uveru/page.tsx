import Link from "next/link";
import { Check } from "lucide-react";
import { routes } from "@/config/site";
import { articles } from "@/content/clanky";
import { pageMetadata } from "@/lib/seo/metadata";
import { webApplicationLd } from "@/lib/seo/structured-data";
import { Breadcrumbs } from "@/components/site/breadcrumbs";
import { JsonLd } from "@/components/site/json-ld";
import { Calculator } from "./_components/calculator";

const title = "Kalkulačka podnikatelského úvěru";
const description =
  "Spočítejte si zdarma a bez registrace, kolik vám banka orientačně půjčí. Zadáte 5 údajů a hned uvidíte rozpětí úvěru, skóre připravenosti a doporučení.";

export const metadata = pageMetadata({
  title: "Kalkulačka úvěru pro firmy a OSVČ – zdarma, bez registrace",
  description,
  path: routes.calculator,
});

export default function CalculatorPage() {
  return (
    <div className="pb-16">
      <JsonLd data={webApplicationLd({ name: title, description, path: routes.calculator })} />
      <div className="border-b border-border bg-surface">
        <div className="container-page flex max-w-3xl flex-col gap-4 py-8 sm:py-12">
          <Breadcrumbs items={[{ name: "Kalkulačka úvěru", path: routes.calculator }]} />
          <h1 className="text-3xl font-extrabold tracking-display text-foreground sm:text-[2.75rem] sm:leading-[3.25rem]">
            {title}
          </h1>
          <p className="text-lg leading-8 text-neutral-700">
            Zadejte pět údajů a hned uvidíte orientační výši úvěru, skóre připravenosti a tři věci,
            na kterých nejvíc záleží. Výsledek je orientační odhad, ne nabídka úvěru.
          </p>
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-neutral-700">
            {["Zdarma", "Bez registrace", "Nic neukládáme"].map((item) => (
              <li key={item} className="flex items-center gap-1.5">
                <Check aria-hidden className="size-4 text-success-700" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="container-page max-w-3xl py-8 sm:py-10">
        <Calculator />

        <section aria-labelledby="jak-pocitame" className="mt-16 flex flex-col gap-4">
          <h2 id="jak-pocitame" className="text-2xl font-bold tracking-heading text-foreground">
            Jak kalkulačka počítá
          </h2>
          <p className="text-[1.0625rem] leading-7 text-neutral-800">
            Postupujeme podobně jako banka, jen zjednodušeně. Ze zisku zjistíme, jakou splátku firma
            unese s rezervou, odečteme splátky, které už platíte, a zbytek přepočítáme na výši úvěru
            podle typické splatnosti pro váš účel. Výsledek omezíme i podle obratu. Skóre
            připravenosti skládáme z ziskovosti, zatížení současnými splátkami, prostoru pro novou
            splátku, velikosti obratu a úplnosti údajů.
          </p>
          <p className="text-[1.0625rem] leading-7 text-neutral-800">
            Výpočet je pevně daný a stejné údaje dají vždy stejný výsledek. Umělá inteligence do něj
            nevstupuje. Banky ale posuzují i další věci, třeba historii splácení, zajištění nebo
            obor, proto jde jen o orientační odhad.
          </p>
          <p className="text-[1.0625rem] leading-7 text-neutral-800">
            Chcete vědět víc? Přečtěte si, jaké{" "}
            <Link
              href="/podklady-k-uveru-pro-sro"
              className="font-semibold text-primary underline underline-offset-4"
            >
              podklady k úvěru chce banka
            </Link>{" "}
            nebo{" "}
            <Link
              href="/proc-banka-zamitla-uver"
              className="font-semibold text-primary underline underline-offset-4"
            >
              proč banky úvěry zamítají
            </Link>
            .
          </p>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {articles.map((article) => (
              <li key={article.slug}>
                <Link
                  href={`/${article.slug}`}
                  className="flex h-full items-center rounded-lg border border-border bg-surface px-4 py-3 text-[0.9375rem] font-semibold text-foreground hover:border-petrol-300 hover:text-primary"
                >
                  {article.navLabel}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
