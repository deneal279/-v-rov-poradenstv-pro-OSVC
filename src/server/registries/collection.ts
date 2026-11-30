import type { LegalFormGroup } from "./legal-forms";

/**
 * Sbírka listin veřejného rejstříku (or.justice.cz). Veřejné API pro stažení listin nemá,
 * automatické stahování proto neděláme – nabídneme odkaz a nahrání.
 * [OVĚŘIT] formát odkazu na vyhledání podle IČO a podmínky užití portálu.
 */
export type CollectionInfo =
  { applicable: true; searchUrl: string; note: string } | { applicable: false; reason: string };

export function collectionOfDocuments(
  ico: string,
  group: LegalFormGroup,
  inPublicRegister: boolean,
): CollectionInfo {
  if (group === "osvc") {
    return {
      applicable: false,
      reason:
        "Živnostníci účetní závěrky do sbírky listin nezakládají. Banka bude vycházet z daňových přiznání.",
    };
  }
  if (!inPublicRegister && group === "jina_po") {
    return { applicable: false, reason: "Subjekt není zapsán ve veřejném rejstříku." };
  }
  return {
    applicable: true,
    searchUrl: `https://or.justice.cz/ias/ui/rejstrik-$firma?ico=${encodeURIComponent(ico)}`,
    note: "Účetní závěrky najdete ve sbírce listin. Automaticky je stáhnout neumíme – otevřete odkaz, nebo je nahrajete v kroku Dokumenty.",
  };
}
