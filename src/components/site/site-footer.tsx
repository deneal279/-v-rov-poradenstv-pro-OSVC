import Link from "next/link";
import { cacheLife } from "next/cache";
import { routes, site } from "@/config/site";
import { articles } from "@/content/clanky";
import { Logo } from "./logo";

const columns = [
  {
    title: "Služba",
    links: [
      { href: routes.calculator, label: "Kalkulačka úvěru" },
      { href: routes.banks, label: "Banky a sazby" },
      { href: "/#jak-to-funguje", label: "Jak to funguje" },
      { href: "/#proc-zdarma", label: "Proč je to zdarma" },
      { href: "/#caste-dotazy", label: "Časté dotazy" },
    ],
  },
  {
    title: "Průvodci",
    links: articles.map((article) => ({ href: `/${article.slug}`, label: article.navLabel })),
  },
  {
    title: "O nás",
    links: [
      { href: routes.about, label: "Kdo jsme" },
      { href: routes.privacy, label: "Ochrana osobních údajů" },
      { href: routes.terms, label: "Podmínky použití" },
      { href: routes.cookies, label: "Cookies" },
    ],
  },
];

/** Rok se spočítá při prerenderu a cachuje (Cache Components nepovolují `new Date()` v render). */
async function CopyrightYear() {
  "use cache";
  cacheLife("max");
  return <>{new Date().getFullYear()}</>;
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="container-page grid gap-10 py-12 md:grid-cols-[1.2fr_2fr]">
        <div className="flex max-w-sm flex-col gap-4">
          <Logo />
          <p className="text-sm text-muted-foreground">
            Pomáháme malým firmám a OSVČ připravit se na podnikatelský úvěr. Nejsme banka. Výsledky
            jsou orientační a nejsou nabídkou ani příslibem úvěru.
          </p>
        </div>
        <nav aria-label="Odkazy v patičce" className="grid gap-8 sm:grid-cols-3">
          {columns.map((column) => (
            <div key={column.title} className="flex flex-col gap-3">
              <p className="text-sm font-bold text-foreground">{column.title}</p>
              <ul className="flex flex-col gap-1">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="inline-block py-1.5 text-sm text-neutral-700 hover:text-primary hover:underline"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <div className="border-t border-border">
        <div className="container-page flex flex-col gap-2 py-6 text-xs leading-5 text-muted-foreground">
          <p>
            Provozovatel: {site.organization.legalName}, IČO {site.organization.ico},{" "}
            {site.organization.address}. Úvěry zprostředkovává poradce – vázaný zástupce{" "}
            {site.organization.financialGroup}. [DOPLNIT – povinné informace o zprostředkovateli a
            odkaz do registru ČNB]
          </p>
          <p>
            © <CopyrightYear /> {site.name}
          </p>
        </div>
      </div>
    </footer>
  );
}
