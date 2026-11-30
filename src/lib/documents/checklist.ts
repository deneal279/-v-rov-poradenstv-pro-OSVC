import type { DocType } from "./types";

/**
 * Požadované dokumenty podle typu firmy, daňového režimu a účelu úvěru.
 * [DOPLNIT s garantem] – obvyklé požadavky bank, liší se banka od banky.
 */
export type ChecklistTemplate = {
  code: string;
  docType: DocType;
  title: string;
  help: string;
  required: boolean;
};

export function buildChecklist(input: {
  isNaturalPerson: boolean;
  taxRegime: string | null;
  purpose: string | null;
}): ChecklistTemplate[] {
  const items: ChecklistTemplate[] = [];
  if (input.isNaturalPerson) {
    if (input.taxRegime === "pausalni_dan") {
      items.push({
        code: "vypisy",
        docType: "vypis_z_uctu",
        title: "Výpisy z podnikatelského účtu za 6–12 měsíců",
        help: "V paušální dani se přiznání nepodává, příjem doložíte výpisy. Stáhnete je v internetovém bankovnictví jako PDF nebo CSV.",
        required: true,
      });
    } else {
      items.push(
        {
          code: "danove_priznani",
          docType: "danove_priznani",
          title: "Daňová přiznání za poslední 2 roky",
          help: "Přiznání k dani z příjmů fyzických osob i s přílohou č. 1. Najdete ho v daňové informační schránce na mojedane.cz nebo u účetní.",
          required: true,
        },
        {
          code: "vypisy",
          docType: "vypis_z_uctu",
          title: "Výpisy z podnikatelského účtu za posledních 6 měsíců",
          help: "Stáhněte je v internetovém bankovnictví jako PDF nebo CSV.",
          required: true,
        },
      );
    }
  } else {
    items.push(
      {
        code: "rozvaha",
        docType: "rozvaha",
        title: "Rozvaha za poslední 2 roky",
        help: "Součást účetní závěrky. Má ji účetní, je také ve sbírce listin obchodního rejstříku.",
        required: true,
      },
      {
        code: "vysledovka",
        docType: "vysledovka",
        title: "Výkaz zisku a ztráty za poslední 2 roky",
        help: "Součást účetní závěrky – u účetní nebo ve sbírce listin.",
        required: true,
      },
      {
        code: "danove_priznani",
        docType: "danove_priznani",
        title: "Daňová přiznání k dani z příjmů PO za 2 roky",
        help: "Najdete je v daňové informační schránce na mojedane.cz nebo u účetní.",
        required: true,
      },
      {
        code: "vypisy",
        docType: "vypis_z_uctu",
        title: "Výpisy z podnikatelských účtů za 6 měsíců",
        help: "Z internetového bankovnictví jako PDF nebo CSV, ze všech účtů firmy.",
        required: true,
      },
    );
  }
  items.push({
    code: "prehled_uveru",
    docType: "prehled_uveru",
    title: "Přehled současných úvěrů a leasingů",
    help: "Stačí tabulka: u koho, zůstatek, měsíční splátka, do kdy. Pokud žádné nemáte, označte „Nepotřebuji“.",
    required: false,
  });
  if (input.purpose && ["stroje", "vozidla", "nemovitost"].includes(input.purpose)) {
    items.push({
      code: "nabidka",
      docType: "nabidka_faktura",
      title: "Nabídka nebo faktura k investici",
      help: "Od dodavatele stroje, vozidla nebo stavby. Ukáže bance, kolik přesně potřebujete.",
      required: true,
    });
  }
  return items;
}
