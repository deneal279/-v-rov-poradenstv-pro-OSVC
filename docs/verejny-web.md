# Veřejný web (fáze 4)

## Stránky

| URL | Obsah | Index |
|---|---|---|
| `/` | Landing: hero, jak to funguje, pro koho, co dostanete, proč zdarma, důvěra, FAQ, sticky CTA na mobilu | ano |
| `/kalkulacka-uveru` | Kalkulačka bez registrace (5 polí, výsledek v prohlížeči) | ano |
| `/clanky` | Rozcestník průvodců | ano |
| `/podklady-k-uveru-pro-sro`, `/uver-pro-osvc`, `/provozni-vs-investicni-uver`, `/zaruka-nrb-jak-na-to`, `/proc-banka-zamitla-uver` | SEO průvodci (MDX v `src/content/clanky/`) | ano |
| `/kdo-jsme`, `/ochrana-osobnich-udaju`, `/podminky-pouziti`, `/cookies` | Šablony [DOPLNIT právníkem] | **ne**, dokud `site.legalDraft = true` |
| `/registrace` | Zástupná stránka do fáze účtů | ne |

## Kalkulačka
- Výpočet: `src/lib/scoring/` – čistá deterministická funkce, parametry v `config.ts` (všechny [DOPLNIT s garantem]), verze konfigurace se zobrazuje u výsledku.
- Vstupy validuje Zod (`schema.ts`), formulář react-hook-form. Pole nemají atribut `name`, aby se údaje při odeslání před hydratací nedostaly do URL.
- Nic se neukládá ani neodesílá. Po kliknutí na „Připravit podklady zdarma“ se vstupy uloží do `sessionStorage` (klíč `kalkulacka-vstupy`) pro předvyplnění registrace.

## Technické SEO
- Metadata: `src/lib/seo/metadata.ts` (`pageMetadata`) – title, description, canonical, Open Graph, Twitter, robots.
- OG obrázky: `opengraph-image.tsx` (generuje se při buildu, písmo Manrope ze `src/assets/og/`). Výchozí obrázek z rootu, vlastní u kalkulačky a článků.
- JSON-LD (`src/lib/seo/structured-data.ts`): Organization + WebSite + HowTo + FAQPage na úvodu, Article + BreadcrumbList (+ HowTo u podkladů a záruky NRB) u článků, WebApplication u kalkulačky, BreadcrumbList všude s drobečky.
- `sitemap.xml`, `robots.txt` (blokuje `/firma`, `/poradce`, `/admin`, `/api/`, `/auth/`, `/design`).
- Všechny veřejné stránky jsou statické (Cache Components). Žádné rastrové obrázky – vizuál produktu jsou skutečné komponenty v HTML.
- Doména: `NEXT_PUBLIC_SITE_URL` [DOPLNIT].

Pozn.: Google od roku 2023 zobrazuje FAQ rich results jen u vybraných webů a HowTo rich results zrušil. Strukturovaná data přesto pomáhají porozumění obsahu (i AI vyhledávačům) a nic nestojí.

## Měření (Plausible, bez cookies)
| Událost | Kdy | Vlastnosti |
|---|---|---|
| `calculator_started` | první fokus do formuláře | – |
| `calculator_completed` | úspěšné odeslání kalkulačky | `purpose`, `level`, `feasible` / `outcome` |
| `signup_started` | klik na „Připravit podklady zdarma“ | `source` |

Nikdy neposíláme částky ani IČO. Skript se načte jen s `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` (volitelně `NEXT_PUBLIC_PLAUSIBLE_SRC`), strategií `lazyOnload`.

## Obsah
- `npm run content:check` – počet slov (1 200–1 800) a počet značek [OVĚŘIT]/[DOPLNIT]. **Před spuštěním webu musí být značek 0.**
- Fakta ze zákonů a státních programů jsou v textech označená [OVĚŘIT] – nic není doplněné odhadem.

## Lighthouse (mobil, produkční build, 30. 11. 2026)
| Stránka | Performance | Accessibility | Best Practices | SEO |
|---|---|---|---|---|
| `/` | 100 | 100 | 100 | 100 |
| `/kalkulacka-uveru` | 95 | 100 | 100 | 100 |
| `/provozni-vs-investicni-uver` | 95 | 100 | 100 | 100 |

LCP 0,8–0,9 s, CLS 0. TBT kolísá 70–260 ms podle zátěže měřicího stroje.
