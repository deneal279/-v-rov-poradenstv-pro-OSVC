import { fetchWithTimeout } from "./http";
import { legalFormGroup, legalFormLabel, type LegalFormGroup } from "./legal-forms";
import { RegistryError, type CheckOutcome, type RegistryDeps } from "./types";

/**
 * ARES REST API v3 (Ministerstvo financí).
 * Dokumentace: https://ares.gov.cz/swagger-ui/ (z vývojového prostředí nedostupná)
 * Názvy polí ověřeny proti open-source klientovi volajícímu živé API (@czagents/ares, 2026).
 * [OVĚŘIT] podmínky užití a limity ARES (nenalezeny).
 */
export const ARES_BASE =
  process.env.ARES_API_BASE_URL ?? "https://ares.gov.cz/ekonomicke-subjekty-v-be/rest";
const TIMEOUT_MS = 4_000;

export type AresAddress = {
  text: string;
  street: string | null;
  city: string | null;
  zip: string | null;
};

export type AresSubject = {
  ico: string;
  name: string;
  legalFormCode: string | null;
  legalForm: string;
  group: LegalFormGroup;
  isNaturalPerson: boolean;
  address: AresAddress;
  foundedOn: string | null;
  dissolvedOn: string | null;
  dic: string | null;
  nace: string[];
  /** Zapsán ve veřejném rejstříku (seznamRegistraci.stavZdrojeVr = AKTIVNI) [OVĚŘIT hodnoty]. */
  inPublicRegister: boolean;
};

export type StatutoryMember = { name: string; role: string | null; isCompany: boolean };
export type StatutoryBody = { name: string; members: StatutoryMember[] };
export type AresVr = { statutoryBodies: StatutoryBody[] };

type RawAddress = {
  textovaAdresa?: string;
  nazevUlice?: string;
  cisloDomovni?: number;
  cisloOrientacni?: number;
  nazevObce?: string;
  nazevCastiObce?: string;
  psc?: number;
};

function mapAddress(raw: RawAddress | undefined): AresAddress {
  const street = raw?.nazevUlice
    ? `${raw.nazevUlice} ${raw.cisloDomovni ?? ""}${raw.cisloOrientacni ? `/${raw.cisloOrientacni}` : ""}`.trim()
    : null;
  const zip = raw?.psc
    ? String(raw.psc)
        .padStart(5, "0")
        .replace(/^(\d{3})(\d{2})$/, "$1 $2")
    : null;
  return {
    text:
      raw?.textovaAdresa ??
      [street, [zip, raw?.nazevObce].filter(Boolean).join(" ")].filter(Boolean).join(", "),
    street,
    city: raw?.nazevObce ?? null,
    zip,
  };
}

export function parseAresSubject(json: unknown): AresSubject {
  const s = json as {
    ico?: string;
    obchodniJmeno?: string;
    pravniForma?: string;
    sidlo?: RawAddress;
    datumVzniku?: string;
    datumZaniku?: string;
    dic?: string;
    czNace?: string[];
    seznamRegistraci?: { stavZdrojeVr?: string };
  };
  if (!s || typeof s !== "object" || !s.ico || !s.obchodniJmeno)
    throw new RegistryError("parse", "Neočekávaná odpověď ARES");
  const code = s.pravniForma ? String(s.pravniForma) : null;
  const group = legalFormGroup(code);
  return {
    ico: String(s.ico).padStart(8, "0"),
    // ARES občas vrací v názvu vícenásobné mezery (ověřeno 4. 12. 2026).
    name: s.obchodniJmeno.replace(/\s+/g, " ").trim(),
    legalFormCode: code,
    legalForm: legalFormLabel(code),
    group,
    isNaturalPerson: group === "osvc",
    address: mapAddress(s.sidlo),
    foundedOn: s.datumVzniku ?? null,
    dissolvedOn: s.datumZaniku ?? null,
    dic: s.dic ? String(s.dic).toUpperCase() : null,
    nace: Array.isArray(s.czNace) ? s.czNace.map(String) : [],
    inPublicRegister: s.seznamRegistraci?.stavZdrojeVr === "AKTIVNI",
  };
}

type RawPerson = {
  fyzickaOsoba?: {
    jmeno?: string;
    prijmeni?: string;
    titulPredJmenem?: string;
    titulZaJmenem?: string;
  };
  pravnickaOsoba?: { obchodniJmeno?: string; nazev?: string };
  funkce?: { nazev?: string } | string;
  /** Živé ARES (4. 12. 2026) vrací funkci v clenstvi.funkce.nazev. */
  clenstvi?: { funkce?: { nazev?: string } | string };
  datumVymazu?: string | null;
};

export function parseAresVr(json: unknown): AresVr {
  const data = json as {
    zaznamy?: Array<{
      stavSubjektu?: string;
      statutarniOrgany?: Array<{
        nazevOrganu?: string;
        datumVymazu?: string | null;
        clenoveOrganu?: RawPerson[];
      }>;
    }>;
  };
  const zaznamy = data?.zaznamy ?? [];
  // Aktivní záznam má přednost – historický bývá na indexu 0 bez statutárů.
  const record = zaznamy.find((z) => z.stavSubjektu === "AKTIVNI") ?? zaznamy[0];
  const bodies = (record?.statutarniOrgany ?? [])
    .filter((o) => !o.datumVymazu)
    .map((o) => ({
      name: o.nazevOrganu ?? "Statutární orgán",
      members: (o.clenoveOrganu ?? [])
        .filter((m) => !m.datumVymazu)
        .map((m) => {
          const fo = m.fyzickaOsoba;
          const po = m.pravnickaOsoba;
          const name = fo
            ? [fo.titulPredJmenem, fo.jmeno, fo.prijmeni, fo.titulZaJmenem]
                .filter(Boolean)
                .join(" ")
            : (po?.obchodniJmeno ?? po?.nazev ?? "Neuvedeno");
          const f = m.funkce ?? m.clenstvi?.funkce;
          const role = typeof f === "string" ? f : (f?.nazev ?? null);
          return { name, role, isCompany: !fo && Boolean(po) };
        }),
    }))
    .filter((b) => b.members.length > 0);
  return { statutoryBodies: bodies };
}

async function getJson(deps: RegistryDeps, url: string) {
  const response = await fetchWithTimeout(
    deps,
    url,
    { headers: { accept: "application/json" } },
    TIMEOUT_MS,
  );
  if (response.status === 404) return null;
  if (!response.ok)
    throw new RegistryError(
      response.status >= 500 ? "service_down" : "http",
      `ARES HTTP ${response.status}`,
    );
  try {
    return await response.json();
  } catch {
    throw new RegistryError("parse", "ARES vrátil neplatný JSON");
  }
}

export async function fetchAresSubject(
  deps: RegistryDeps,
  ico: string,
): Promise<CheckOutcome<AresSubject>> {
  const checkedAt = deps.now().toISOString();
  if (!/^\d{8}$/.test(ico)) return { status: "not_found", checkedAt: deps.now().toISOString() };
  const json = await getJson(deps, `${ARES_BASE}/ekonomicke-subjekty/${ico}`);
  if (json === null) return { status: "not_found", checkedAt };
  return { status: "ok", data: parseAresSubject(json), checkedAt };
}

export async function fetchAresVr(deps: RegistryDeps, ico: string): Promise<CheckOutcome<AresVr>> {
  const checkedAt = deps.now().toISOString();
  if (!/^\d{8}$/.test(ico)) return { status: "not_found", checkedAt: deps.now().toISOString() };
  const json = await getJson(deps, `${ARES_BASE}/ekonomicke-subjekty-vr/${ico}`);
  if (json === null) return { status: "not_found", checkedAt };
  return { status: "ok", data: parseAresVr(json), checkedAt };
}
