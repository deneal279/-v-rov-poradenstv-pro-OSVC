import { routes, site } from "@/config/site";
import { pageMetadata } from "@/lib/seo/metadata";
import { LegalPage } from "@/components/site/legal-page";

export const metadata = pageMetadata({
  title: "Ochrana osobních údajů",
  description: "Jak zpracováváme osobní údaje, proč, jak dlouho a jaká máte práva.",
  path: routes.privacy,
  noindex: site.legalDraft,
});

export default function Page() {
  return (
    <LegalPage
      title="Ochrana osobních údajů"
      path={routes.privacy}
      intro="Informace o zpracování osobních údajů podle nařízení GDPR. [DOPLNIT právníkem]"
      sections={[
        {
          title: "Správce osobních údajů",
          points: [
            `${site.organization.legalName}, IČO ${site.organization.ico}, ${site.organization.address}`,
            `Kontakt pro ochranu osobních údajů: ${site.organization.email}`,
            "Pověřenec pro ochranu osobních údajů: [DOPLNIT, pokud je jmenován]",
          ],
        },
        {
          title: "Jaké údaje zpracováváme",
          points: [
            "Identifikační a kontaktní údaje (jméno, e-mail, telefon) [DOPLNIT]",
            "Údaje o firmě a podnikání (IČO, finanční údaje, nahrané dokumenty) [DOPLNIT]",
            "Technické údaje (přihlášení, auditní záznamy) [DOPLNIT]",
            "Kalkulačka na webu údaje neukládá – výpočet probíhá v prohlížeči.",
          ],
        },
        {
          title: "Účely a právní základy",
          points: [
            "Poskytnutí služby (příprava podkladů, výsledek připravenosti) – [DOPLNIT právní základ]",
            "Předání poradci a zprostředkování úvěru – na základě souhlasu [DOPLNIT]",
            "Plnění právních povinností (např. předpisy proti praní peněz) [DOPLNIT]",
            "Zlepšování služby – anonymní statistiky bez cookies [DOPLNIT]",
          ],
        },
        {
          title: "Zpracování pomocí umělé inteligence",
          points: [
            "Z nahraných dokumentů čteme čísla pomocí AI. AI o ničem nerozhoduje, výpočet je deterministický a konečné slovo má poradce. [DOPLNIT právníkem]",
            "Poskytovatel AI a místo zpracování dat: [DOPLNIT]",
          ],
        },
        {
          title: "Příjemci a zpracovatelé",
          points: [
            "Poradce – vázaný zástupce " +
              site.organization.financialGroup +
              ", jen po vašem souhlasu",
            "Banky – jen po vašem výslovném souhlasu [DOPLNIT]",
            "Zpracovatelé (hosting, databáze, e-mail, analytika) – seznam [DOPLNIT]",
            "Data ukládáme v Evropské unii. [DOPLNIT – případné předávání mimo EU]",
          ],
        },
        {
          title: "Doba uložení",
          points: ["[DOPLNIT právníkem] – lhůty pro jednotlivé kategorie údajů a dokumentů"],
        },
        {
          title: "Vaše práva",
          points: [
            "Právo na přístup, opravu, výmaz, omezení zpracování a přenositelnost",
            "Právo vznést námitku a odvolat souhlas",
            "Data si můžete v aplikaci stáhnout a požádat o jejich výmaz",
            "Právo podat stížnost u Úřadu pro ochranu osobních údajů",
          ],
        },
      ]}
    />
  );
}
