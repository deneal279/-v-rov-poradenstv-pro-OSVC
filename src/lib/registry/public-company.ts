/**
 * Veřejný výřez údajů z ARES pro kalkulačku. Jen to, co kalkulačka potřebuje – žádné osoby,
 * statutáři ani DIČ. Čistá funkce (testovatelná, sdílí ji server i typy na klientovi).
 */
export type PublicCompany = {
  ico: string;
  name: string;
  legalForm: string;
  /** OSVČ = fyzická osoba podnikající. */
  isOsvc: boolean;
  /** RRRR-MM-DD, nebo null, když ARES datum vzniku neuvádí. */
  foundedOn: string | null;
  /** Subjekt v ARES zanikl. */
  dissolved: boolean;
  city: string | null;
};

export type PublicCompanyLookup =
  { status: "ok"; company: PublicCompany } | { status: "not_found" } | { status: "unavailable" };

export function toPublicCompany(subject: {
  ico: string;
  name: string;
  legalForm: string;
  group: string;
  foundedOn: string | null;
  dissolvedOn: string | null;
  address: { city: string | null };
}): PublicCompany {
  return {
    ico: subject.ico,
    name: subject.name,
    legalForm: subject.legalForm,
    isOsvc: subject.group === "osvc",
    foundedOn: subject.foundedOn,
    dissolved: subject.dissolvedOn !== null,
    city: subject.address.city,
  };
}

/** Rok vzniku pro pole „Rok, kdy jste začali podnikat“ – jen platný rok, jinak null. */
export function foundedYearOf(company: PublicCompany): number | null {
  const year = Number(company.foundedOn?.slice(0, 4));
  return Number.isInteger(year) && year >= 1950 && year <= new Date().getFullYear() ? year : null;
}
