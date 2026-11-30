import { routes, site } from "@/config/site";
import { pageMetadata } from "@/lib/seo/metadata";
import { LegalPage } from "@/components/site/legal-page";

export const metadata = pageMetadata({
  title: "Cookies",
  description: "Jaké cookies a podobné technologie používáme. Analytika je bez cookies.",
  path: routes.cookies,
  noindex: site.legalDraft,
});

export default function Page() {
  return (
    <LegalPage
      title="Cookies"
      path={routes.cookies}
      intro="Na veřejném webu nepoužíváme reklamní ani analytické cookies. Návštěvnost měříme nástrojem, který cookies nepotřebuje. [DOPLNIT právníkem – ověřit]"
      sections={[
        {
          title: "Analytika bez cookies",
          points: [
            "Používáme Plausible Analytics – neukládá cookies a nesleduje vás napříč weby. [OVĚŘIT – konfigurace a smluvní podmínky]",
            "Měříme jen souhrnné údaje, například kolik lidí dokončilo kalkulačku. Neměříme zadané částky ani IČO.",
          ],
        },
        {
          title: "Technické cookies",
          points: [
            "Po přihlášení do aplikace používáme nezbytné cookies pro udržení přihlášení. [DOPLNIT – seznam, účel, doba platnosti]",
          ],
        },
        {
          title: "Místní úložiště prohlížeče",
          points: [
            "Kalkulačka si může v rámci relace pamatovat zadané údaje, aby je předvyplnila při registraci. Po zavření prohlížeče se smažou. [DOPLNIT právníkem]",
          ],
        },
        {
          title: "Jak cookies spravovat",
          points: [
            "Cookies můžete smazat nebo zablokovat v nastavení prohlížeče. Bez nezbytných cookies nebude fungovat přihlášení.",
          ],
        },
      ]}
    />
  );
}
