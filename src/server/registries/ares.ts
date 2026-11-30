import "server-only";
import { isValidIco } from "@/lib/ico";
import { isDemo } from "../config";

export type RegistryCompany = {
  ico: string;
  name: string;
  legalForm: string;
  isNaturalPerson: boolean;
  address: string;
  foundedOn: string | null;
  statutory: string[];
  flags: { insolvence: boolean; nespolehlivy_platce_dph: boolean };
  source: "demo" | "ares";
};

/** SMYŠLENÉ záznamy pro demo. */
const DEMO_REGISTRY: Record<string, Omit<RegistryCompany, "ico" | "source">> = {
  "25596641": {
    name: "Pekárna U Mlýna s.r.o.",
    legalForm: "Společnost s ručením omezeným",
    isNaturalPerson: false,
    address: "Mlýnská 3, 779 00 Olomouc",
    foundedOn: "2011-09-01",
    statutory: ["Jana Malá, jednatelka"],
    flags: { insolvence: false, nespolehlivy_platce_dph: false },
  },
  "45274649": {
    name: "Kovo Horák a.s.",
    legalForm: "Akciová společnost",
    isNaturalPerson: false,
    address: "Tovární 210, 530 02 Pardubice",
    foundedOn: "1995-01-01",
    statutory: ["Karel Horák, předseda představenstva"],
    flags: { insolvence: false, nespolehlivy_platce_dph: false },
  },
  "11111127": {
    name: "Elektro Svoboda",
    legalForm: "Fyzická osoba podnikající",
    isNaturalPerson: true,
    address: "Nádražní 5, 586 01 Jihlava",
    foundedOn: "2024-02-10",
    statutory: [],
    flags: { insolvence: true, nespolehlivy_platce_dph: false },
  },
};

function demoLookup(ico: string): RegistryCompany {
  const known = DEMO_REGISTRY[ico];
  if (known) return { ico, source: "demo", ...known };
  // Libovolné jiné platné IČO → vygenerovaná smyšlená firma.
  const n = Number(ico.slice(-3));
  return {
    ico,
    name: `Demo firma ${ico.slice(0, 4)} s.r.o.`,
    legalForm: "Společnost s ručením omezeným",
    isNaturalPerson: false,
    address: `Ukázková ${(n % 90) + 1}, 110 00 Praha`,
    foundedOn: `${2005 + (n % 18)}-0${(n % 9) + 1}-01`,
    statutory: ["Jednatel (demo)"],
    flags: { insolvence: false, nespolehlivy_platce_dph: false },
    source: "demo",
  };
}

/**
 * Vyhledání firmy v registru. Demo: smyšlená data.
 * Produkce: ARES REST API. [OVĚŘIT] mapování polí a podmínky užití; insolvence a DPH zatím neověřujeme [DOPLNIT].
 */
export async function lookupCompany(ico: string): Promise<RegistryCompany | null> {
  if (!isValidIco(ico)) return null;
  if (isDemo) {
    await new Promise((resolve) => setTimeout(resolve, 400));
    return demoLookup(ico);
  }
  const base = process.env.ARES_API_BASE_URL ?? "https://ares.gov.cz/ekonomicke-subjekty-v-be/rest";
  const response = await fetch(`${base}/ekonomicke-subjekty/${ico}`, {
    signal: AbortSignal.timeout(5000),
    headers: { accept: "application/json" },
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`ARES odpověděl ${response.status}`);
  const data = (await response.json()) as {
    obchodniJmeno?: string;
    pravniForma?: string;
    datumVzniku?: string;
    sidlo?: { textovaAdresa?: string };
  };
  return {
    ico,
    name: data.obchodniJmeno ?? "",
    legalForm: data.pravniForma ?? "",
    isNaturalPerson: ["101", "105", "107"].includes(data.pravniForma ?? ""),
    address: data.sidlo?.textovaAdresa ?? "",
    foundedOn: data.datumVzniku ?? null,
    statutory: [],
    flags: { insolvence: false, nespolehlivy_platce_dph: false },
    source: "ares",
  };
}
