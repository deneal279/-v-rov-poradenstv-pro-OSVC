import type { FaqItem } from "@/lib/seo/structured-data";

export const steps = [
  {
    name: "Spočítejte si orientační výši",
    text: "Zadáte 5 údajů z daňového přiznání a hned uvidíte rozpětí úvěru, skóre připravenosti a tři nejdůležitější doporučení. Bez registrace.",
    time: "1 minuta",
  },
  {
    name: "Nahrajte doklady",
    text: "Podle typu firmy a účelu dostanete seznam na míru. Aplikace z dokladů přečte čísla, u každého ukáže zdroj a vy je jen zkontrolujete.",
    time: "cca 10 minut",
  },
  {
    name: "Získejte balíček a poradce",
    text: "Stáhnete si přehledný balíček podkladů pro banku. Když chcete, případ převezme poradce, vybere vhodné banky a úvěr s vámi dotáhne.",
    time: "pár minut",
  },
];

export const faq: FaqItem[] = [
  {
    question: "Kolik si může moje firma půjčit?",
    answer:
      "Záleží hlavně na tom, kolik firma vydělá a kolik už splácí. Banka spočítá, jaká část zisku zbude na novou splátku, a podle splatnosti z ní odvodí výši úvěru. Naše kalkulačka vám orientační rozpětí ukáže za minutu. Nejde o nabídku ani příslib úvěru.",
  },
  {
    question: "Jaké podklady chce banka k podnikatelskému úvěru?",
    answer:
      "Obvykle účetní výkazy nebo daňová přiznání za poslední dva roky, průběžné výsledky za letošek, výpisy z podnikatelských účtů, potvrzení o bezdlužnosti a podklady k účelu úvěru, třeba nabídku na stroj. Přesný seznam se liší podle banky a typu firmy. V aplikaci dostanete seznam na míru.",
  },
  {
    question: "Půjčí banka OSVČ s paušální daní?",
    answer:
      "Ano, ale protože v paušálním režimu obvykle nepodáváte daňové přiznání, musíte příjem doložit jinak, nejčastěji výpisy z podnikatelského účtu a přehledem příjmů. Banky k tomu přistupují různě, proto se vyplatí vědět, kam žádost poslat.",
  },
  {
    question: "Je to opravdu zdarma? Kdo to platí?",
    answer:
      "Kalkulace, příprava podkladů i balíček pro banku jsou pro vás zdarma. Pokud s pomocí našeho poradce úvěr sjednáte, banka mu vyplatí provizi. Tak se služba financuje. Za základní službu nic neplatíte.",
  },
  {
    question: "Je výsledek kalkulačky příslib úvěru?",
    answer:
      "Ne. Skóre i rozpětí jsou orientační odhad z údajů, které zadáte. O úvěru vždy rozhoduje banka podle svých pravidel a kompletních podkladů. Výsledek vám ale ukáže, jestli má smysl žádat a na co se připravit.",
  },
  {
    question: "Ovlivní kalkulačka můj záznam v registrech?",
    answer:
      "Ne. Kalkulačka počítá jen s čísly, která zadáte, nic neukládá a nikam nic neposílá. Do úvěrových registrů nahlíží až banka, když skutečně podáte žádost.",
  },
  {
    question: "Jak dlouho trvá vyřízení podnikatelského úvěru?",
    answer:
      "Od několika dní u jednodušších úvěrů po několik týdnů u investic se zajištěním nemovitostí. Nejvíc času obvykle zabere sběr chybějících podkladů, a právě ten s aplikací zkrátíte.",
  },
  {
    question: "Proč banka zamítla můj úvěr?",
    answer:
      "Nejčastěji kvůli slabému cash flow, kdy po stávajících splátkách nezbývá na novou. Dalšími důvody bývají dluhy, záznamy v registrech, nedoplatky vůči státu nebo neúplné podklady. Většina důvodů se dá řešit, podrobně je rozebíráme v našem průvodci.",
  },
  {
    question: "Co je záruka NRB a pomůže mi?",
    answer:
      "Národní rozvojová banka se může zaručit za část vašeho úvěru, takže banka nese menší riziko. Pomáhá hlavně firmám, které splátky zvládnou, ale chybí jim zajištění. Programy a podmínky se mění, aktuální nabídku je potřeba ověřit.",
  },
  {
    question: "Jak chráníte moje data?",
    answer:
      "Data ukládáme v Evropské unii, dokumenty v šifrovaném soukromém úložišti a přístup k nim máte jen vy a poradce, kterému případ sami předáte. Bance nic neposíláme bez vašeho souhlasu. Kalkulačka nic neukládá.",
  },
];
