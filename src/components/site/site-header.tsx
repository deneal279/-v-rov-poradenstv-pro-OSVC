import Link from "next/link";
import { routes } from "@/config/site";
import { Button } from "@/components/ui/button";
import { Logo } from "./logo";
import { MobileMenu } from "./mobile-menu";

const nav = [
  { href: "/#jak-to-funguje", label: "Jak to funguje" },
  { href: routes.calculator, label: "Kalkulačka" },
  { href: routes.banks, label: "Banky" },
  { href: routes.articles, label: "Průvodci" },
  { href: routes.about, label: "Kdo jsme" },
];

/** Hlavička: na mobilu logo + CTA + menu (<details>, funguje i bez JS). */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-surface/90 backdrop-blur supports-[backdrop-filter]:bg-surface/80">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Logo compactOnMobile="xs" />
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
        <div className="flex items-center gap-2">
          <Button asChild size="sm" variant="accent" className="sm:h-10 sm:px-4">
            <Link href={routes.calculator}>Spočítat úvěr</Link>
          </Button>
          <MobileMenu items={nav} />
        </div>
      </div>
    </header>
  );
}
