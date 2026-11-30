import { fetchAresSubject, fetchAresVr, type AresSubject, type AresVr } from "./ares";
import { cachedCheck } from "./http";
import { checkInsolvency, type InsolvencyResult } from "./isir";
import { collectionOfDocuments, type CollectionInfo } from "./collection";
import type { CheckOutcome, RegistryDeps } from "./types";
import { checkVatPayer, type VatResult } from "./vat";

export type CompanyProfile = {
  ico: string;
  ares: CheckOutcome<AresSubject>;
  vr: CheckOutcome<AresVr>;
  insolvency: CheckOutcome<InsolvencyResult>;
  vat: CheckOutcome<VatResult>;
  collection: CollectionInfo | null;
};

/**
 * Profil firmy z registrů. ARES je základ; ostatní kontroly běží souběžně a jejich výpadek
 * nic nezastaví – uživatel může údaje doplnit ručně.
 */
export async function lookupCompanyProfile(
  deps: RegistryDeps,
  ico: string,
): Promise<CompanyProfile> {
  const checkedAt = deps.now().toISOString();
  const ares = await cachedCheck(deps, "ares", ico, () => fetchAresSubject(deps, ico));
  const subject = ares.status === "ok" ? ares.data : null;

  const [vr, insolvency, vat] = await Promise.all([
    subject && !subject.isNaturalPerson && subject.inPublicRegister
      ? cachedCheck(deps, "ares_vr", ico, () => fetchAresVr(deps, ico))
      : Promise.resolve<CheckOutcome<AresVr>>({
          status: "not_applicable",
          reason: subject?.isNaturalPerson
            ? "Živnostník nemá statutární orgán."
            : "Bez zápisu ve veřejném rejstříku.",
          checkedAt,
        }),
    // Insolvenci kontrolujeme i při výpadku ARES – stačí IČO.
    cachedCheck(deps, "isir", ico, () => checkInsolvency(deps, ico)),
    subject
      ? cachedCheck(deps, "dph", subject.dic ?? `bez-dic:${ico}`, () =>
          checkVatPayer(deps, subject.dic),
        )
      : Promise.resolve<CheckOutcome<VatResult>>({
          status: "not_applicable",
          reason: "Bez údajů z ARES nelze ověřit.",
          checkedAt,
        }),
  ]);

  return {
    ico,
    ares,
    vr,
    insolvency,
    vat,
    collection: subject
      ? collectionOfDocuments(ico, subject.group, subject.inPublicRegister)
      : null,
  };
}
