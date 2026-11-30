/**
 * Registr článků (SEO průvodců). Obsah je v `<slug>.mdx`, stránka v `src/app/(verejne)/<slug>/`.
 * Fakta ze zákonů a státních programů jsou v textech označená [OVĚŘIT].
 */

export type Article = {
  slug: string;
  /** H1 na stránce */
  title: string;
  /** <title> – max. ~60 znaků, bez názvu webu */
  seoTitle: string;
  /** meta description – max. ~155 znaků */
  description: string;
  /** Úvodní odstavec pod H1 */
  perex: string;
  /** Krátký název do navigace a drobečků */
  navLabel: string;
  published: string;
  modified: string;
  related: string[];
  /** Kroky pro HowTo JSON-LD, pokud dává smysl */
  howTo?: { name: string; steps: { name: string; text: string }[] };
};

export const articles: Article[] = [
  {
    slug: "podklady-k-uveru-pro-sro",
    title: "Podklady k úvěru pro s.r.o.: co banka chce a kde to vzít",
    seoTitle: "Podklady k úvěru pro s.r.o. – kompletní seznam",
    description:
      "Kompletní seznam podkladů, které banka chce k podnikatelskému úvěru pro s.r.o. Co připravit, kde dokumenty najdete a jak se vyhnout zdržení.",
    perex:
      "Nejčastější důvod, proč se úvěr pro s.r.o. táhne týdny, nejsou čísla, ale chybějící papíry. Tady je seznam podkladů, které banky obvykle chtějí, i s tipy, kde je rychle sehnat.",
    navLabel: "Podklady k úvěru pro s.r.o.",
    published: "2026-11-30",
    modified: "2026-11-30",
    related: ["provozni-vs-investicni-uver", "proc-banka-zamitla-uver", "zaruka-nrb-jak-na-to"],
    howTo: {
      name: "Jak připravit podklady k úvěru pro s.r.o.",
      steps: [
        {
          name: "Účetní výkazy",
          text: "Připravte rozvahu a výkaz zisku a ztráty za poslední dva uzavřené roky.",
        },
        {
          name: "Daňová přiznání",
          text: "Doložte přiznání k dani z příjmů právnických osob za stejné období.",
        },
        {
          name: "Průběžné výsledky",
          text: "Požádejte účetní o předvahu nebo průběžné výkazy za letošní rok.",
        },
        {
          name: "Výpisy z účtů",
          text: "Stáhněte výpisy z podnikatelských účtů za posledních několik měsíců.",
        },
        {
          name: "Potvrzení o bezdlužnosti",
          text: "Požádejte finanční úřad, správu sociálního zabezpečení a zdravotní pojišťovnu o potvrzení.",
        },
        {
          name: "Podklady k účelu",
          text: "Přidejte nabídku, rozpočet nebo smlouvy, které dokládají, na co úvěr použijete.",
        },
      ],
    },
  },
  {
    slug: "uver-pro-osvc",
    title: "Úvěr pro OSVČ: kdy vám banka půjčí a jak se připravit",
    seoTitle: "Úvěr pro OSVČ – podmínky, doklady a tipy",
    description:
      "Jak banky posuzují úvěr pro OSVČ, proč záleží na základu daně a paušálních výdajích, co doložit při paušální dani a jak zvýšit šanci na schválení.",
    perex:
      "Živnostník to má u banky trochu jinak než firma s účetnictvím. Banka nevidí rozvahu, ale vaše daňové přiznání a účty. Vysvětlíme, z čeho počítá a jak se připravit.",
    navLabel: "Úvěr pro OSVČ",
    published: "2026-11-30",
    modified: "2026-11-30",
    related: ["proc-banka-zamitla-uver", "provozni-vs-investicni-uver", "zaruka-nrb-jak-na-to"],
  },
  {
    slug: "provozni-vs-investicni-uver",
    title: "Provozní, nebo investiční úvěr? Rozdíly a jak vybrat",
    seoTitle: "Provozní vs. investiční úvěr – rozdíly a výběr",
    description:
      "Srozumitelné srovnání provozního a investičního úvěru, kontokorentu a leasingu. Kdy se hodí který, jak se liší splatnost a zajištění a jak nevybrat špatně.",
    perex:
      "Špatně zvolený typ úvěru umí zbytečně zatížit cash flow. Rozdíl je jednoduchý: provozní úvěr financuje běžný chod firmy, investiční to, co firmě vydrží roky.",
    navLabel: "Provozní vs. investiční úvěr",
    published: "2026-11-30",
    modified: "2026-11-30",
    related: ["podklady-k-uveru-pro-sro", "zaruka-nrb-jak-na-to", "uver-pro-osvc"],
  },
  {
    slug: "zaruka-nrb-jak-na-to",
    title: "Záruka NRB: jak funguje a jak o ni požádat",
    seoTitle: "Záruka NRB k úvěru – jak funguje a jak na to",
    description:
      "Co je záruka Národní rozvojové banky, komu pomůže získat úvěr, jak probíhá žádost přes banku a na co si dát pozor. Srozumitelně a bez žargonu.",
    perex:
      "Máte dobrý podnikatelský plán, ale bance chybí zajištění? Státní záruka může být přesně ten dílek, který chybí. Vysvětlíme, jak funguje a jak postupovat.",
    navLabel: "Záruka NRB",
    published: "2026-11-30",
    modified: "2026-11-30",
    related: ["provozni-vs-investicni-uver", "podklady-k-uveru-pro-sro", "proc-banka-zamitla-uver"],
    howTo: {
      name: "Jak získat úvěr se zárukou NRB",
      steps: [
        {
          name: "Ověřte program",
          text: "Na webu Národní rozvojové banky zjistěte, který program je aktuálně otevřený a zda na něj dosáhnete.",
        },
        {
          name: "Připravte projekt",
          text: "Sepište účel, rozpočet a přínos investice a připravte běžné podklady k úvěru.",
        },
        {
          name: "Vyberte banku",
          text: "Obraťte se na banku, která se zárukami NRB pracuje, nebo na poradce.",
        },
        {
          name: "Podejte žádost",
          text: "Banka posoudí úvěr a se zárukou vám pomůže podle pravidel programu.",
        },
        {
          name: "Dodržujte podmínky",
          text: "Po schválení plňte podmínky programu, například účel a udržitelnost investice.",
        },
      ],
    },
  },
  {
    slug: "proc-banka-zamitla-uver",
    title: "Proč banka zamítla úvěr: nejčastější důvody a co s nimi",
    seoTitle: "Proč banka zamítla úvěr – důvody a řešení",
    description:
      "Nejčastější důvody, proč banka zamítne podnikatelský úvěr: slabé cash flow, dluhy, záznamy v registrech nebo chybějící podklady. A co udělat, aby to příště vyšlo.",
    perex:
      "Zamítnutí bolí, hlavně když nevíte proč. Dobrá zpráva: většina důvodů se opakuje a dá se s nimi pracovat. Projdeme je jeden po druhém i s tím, co dělat dál.",
    navLabel: "Proč banka zamítla úvěr",
    published: "2026-11-30",
    modified: "2026-11-30",
    related: ["podklady-k-uveru-pro-sro", "uver-pro-osvc", "zaruka-nrb-jak-na-to"],
  },
];

export function getArticle(slug: string): Article {
  const article = articles.find((a) => a.slug === slug);
  if (!article) throw new Error(`Neznámý článek: ${slug}`);
  return article;
}
