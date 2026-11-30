import Link from "next/link";
import { routes } from "@/config/site";
import { Button } from "@/components/ui/button";
import { Logo } from "./logo";

const nav = [
  { href: "/#jak-to-funguje", label: "Jak to funguje" },
  { href: routes.calculator, label: "Kalkulačka" },
  { href: routes.articles, label: "Průvodci" },
  { href: routes.about, label: "Kdo jsme" },
];

/** Hlavička bez JavaScriptu: na mobilu logo + CTA, navigace je v patičce. */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-surface/90 backdrop-blur supports-[backdrop-filter]:bg-surface/80">
      <a
        href="#obsah"
        className="sr-only rounded-md bg-primary px-4 py-2 font-semibold text-primary-foreground focus:not-sr-only focus:absolute focus:top-3 focus:left-4 focus:z-50"
      >
        Přeskočit na obsah
      </a>
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Logo />
        <nav aria-label="Hlavní navigace" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {nav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="rounded-md px-3 py-2 text-[0.9375rem] font-medium text-neutral-700 hover:bg-neutral-100 hover:text-foreground"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <Button asChild size="sm" className="sm:h-10 sm:px-4">
          <Link href={routes.calculator}>Spočítat úvěr</Link>
        </Button>
      </div>
    </header>
  );
}
