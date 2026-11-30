import { routes, site } from "@/config/site";
import { pageMetadata } from "@/lib/seo/metadata";
import { LegalPage } from "@/components/site/legal-page";

export const metadata = pageMetadata({
  title: "Podmínky použití",
  description: "Podmínky používání služby pro přípravu na podnikatelský úvěr.",
  path: routes.terms,
  noindex: site.legalDraft,
});

export default function Page() {
  return (
    <LegalPage
      title="Podmínky použití"
      path={routes.terms}
      intro="Podmínky, za kterých můžete používat web a aplikaci. [DOPLNIT právníkem]"
      sections={[
        {
          title: "Provozovatel",
          points: [
            `${site.organization.legalName}, IČO ${site.organization.ico}, ${site.organization.address}`,
          ],
        },
        {
          title: "Co služba je a co není",
          points: [
            "Služba pomáhá podnikatelům připravit se na podnikatelský úvěr.",
            "Výsledky (skóre, rozpětí, doporučení) jsou orientační a nejsou nabídkou, příslibem úvěru ani úrokové sazby.",
            "Služba se nevztahuje na spotřebitelské úvěry. [DOPLNIT právníkem]",
            "Provozovatel není banka. [DOPLNIT]",
          ],
        },
        {
          title: "Registrace a účet",
          points: [
            "[DOPLNIT právníkem] – podmínky registrace, oprávnění jednat za firmu, zabezpečení účtu",
          ],
        },
        {
          title: "Zprostředkování úvěru",
          points: [
            "Případ převezme poradce – vázaný zástupce " +
              site.organization.financialGroup +
              " – jen na vaši žádost a s vaším souhlasem.",
            "Odměna poradce: [DOPLNIT – model odměny a povinné informace]",
          ],
        },
        { title: "Odpovědnost", points: ["[DOPLNIT právníkem]"] },
        { title: "Změny podmínek a závěrečná ustanovení", points: ["[DOPLNIT právníkem]"] },
      ]}
    />
  );
}
