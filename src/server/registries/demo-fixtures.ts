/**
 * SMYŠLENÁ data pro demo ve formátu skutečných odpovědí služeb (ARES JSON, ISIR a MFČR SOAP XML).
 * Demo tak prochází stejným parsovacím kódem jako produkce.
 */

type DemoCompany = {
  name: string;
  pravniForma: string;
  street: string;
  number: number;
  city: string;
  psc: number;
  founded: string;
  dic: string | null;
  nace: string[];
  vr: boolean;
  statutory?: Array<{
    organ: string;
    members: Array<{ jmeno: string; prijmeni: string; funkce: string }>;
  }>;
  insolvency?: { state: string; senat: string; bc: string; rocnik: string };
  vat?: "ANO" | "NE";
  /** Simulace výpadku služby */
  outage?: Array<"ares" | "isir" | "dph">;
};

export const DEMO_COMPANIES: Record<string, DemoCompany> = {
  "25596641": {
    name: "Pekárna U Mlýna s.r.o.",
    pravniForma: "112",
    street: "Mlýnská",
    number: 3,
    city: "Olomouc",
    psc: 77900,
    founded: "2011-09-01",
    dic: "CZ25596641",
    nace: ["10710", "47240"],
    vr: true,
    statutory: [
      {
        organ: "Statutární orgán",
        members: [{ jmeno: "Jana", prijmeni: "Malá", funkce: "jednatelka" }],
      },
    ],
    vat: "NE",
  },
  "45274649": {
    name: "Kovo Horák a.s.",
    pravniForma: "121",
    street: "Tovární",
    number: 210,
    city: "Pardubice",
    psc: 53002,
    founded: "1995-01-01",
    dic: "CZ45274649",
    nace: ["25620", "28410"],
    vr: true,
    statutory: [
      {
        organ: "Představenstvo",
        members: [
          { jmeno: "Karel", prijmeni: "Horák", funkce: "předseda představenstva" },
          { jmeno: "Eva", prijmeni: "Horáková", funkce: "člen představenstva" },
        ],
      },
    ],
    vat: "ANO",
    outage: ["isir"],
  },
  "11111127": {
    name: "Petr Svoboda",
    pravniForma: "101",
    street: "Nádražní",
    number: 5,
    city: "Jihlava",
    psc: 58601,
    founded: "2019-02-10",
    dic: "CZ7601011234",
    nace: ["43210"],
    vr: false,
    insolvency: { state: "ODDLUZENI", senat: "41", bc: "1234", rocnik: "2025" },
    vat: "NE",
  },
  "87654326": {
    name: "Tomáš Dvořák",
    pravniForma: "101",
    street: "Lipová",
    number: 7,
    city: "České Budějovice",
    psc: 37001,
    founded: "2022-05-15",
    dic: null,
    nace: ["43220"],
    vr: false,
  },
  "12345679": {
    name: "Strojírna Novák s.r.o.",
    pravniForma: "112",
    street: "Průmyslová",
    number: 12,
    city: "Brno",
    psc: 60200,
    founded: "2017-03-01",
    dic: "CZ12345679",
    nace: ["25620"],
    vr: true,
    statutory: [
      {
        organ: "Statutární orgán",
        members: [{ jmeno: "Petr", prijmeni: "Novák", funkce: "jednatel" }],
      },
    ],
    vat: "NE",
  },
  // Výpadek ARES → ruční vyplnění
  "00000019": {
    name: "",
    pravniForma: "112",
    street: "",
    number: 0,
    city: "",
    psc: 0,
    founded: "",
    dic: null,
    nace: [],
    vr: false,
    outage: ["ares"],
  },
};

/** Ostatní platná IČO → vygenerovaná smyšlená s.r.o. */
export function demoCompany(ico: string): DemoCompany {
  const known = DEMO_COMPANIES[ico];
  if (known) return known;
  const n = Number(ico.slice(-3));
  return {
    name: `Demo firma ${ico.slice(0, 4)} s.r.o.`,
    pravniForma: "112",
    street: "Ukázková",
    number: (n % 90) + 1,
    city: "Praha",
    psc: 11000,
    founded: `${2005 + (n % 18)}-0${(n % 9) + 1}-01`,
    dic: `CZ${ico}`,
    nace: ["62010"],
    vr: true,
    statutory: [
      {
        organ: "Statutární orgán",
        members: [{ jmeno: "Jan", prijmeni: "Ukázkový", funkce: "jednatel" }],
      },
    ],
    vat: "NE",
  };
}

export function aresSubjectJson(ico: string, c: DemoCompany) {
  return {
    ico,
    obchodniJmeno: c.name,
    sidlo: {
      nazevObce: c.city,
      nazevUlice: c.street,
      cisloDomovni: c.number,
      psc: c.psc,
      textovaAdresa: `${c.street} ${c.number}, ${String(c.psc).replace(/^(\d{3})(\d{2})$/, "$1 $2")} ${c.city}`,
    },
    pravniForma: c.pravniForma,
    datumVzniku: c.founded,
    ...(c.dic ? { dic: c.dic } : {}),
    czNace: c.nace,
    seznamRegistraci: { stavZdrojeVr: c.vr ? "AKTIVNI" : "NEEXISTUJICI" },
  };
}

export function aresVrJson(ico: string, c: DemoCompany) {
  return {
    icoId: ico,
    zaznamy: [
      {
        stavSubjektu: "AKTIVNI",
        statutarniOrgany: (c.statutory ?? []).map((o) => ({
          nazevOrganu: o.organ,
          clenoveOrganu: o.members.map((m) => ({
            fyzickaOsoba: { jmeno: m.jmeno, prijmeni: m.prijmeni },
            funkce: { nazev: m.funkce },
          })),
        })),
      },
    ],
  };
}

export function isirXml(ico: string, c: DemoCompany) {
  const inner = c.insolvency
    ? `<data><ic>${ico}</ic><nazevOsoby>${c.name}</nazevOsoby><cisloSenatu>${c.insolvency.senat}</cisloSenatu><druhVec>INS</druhVec><bcVec>${c.insolvency.bc}</bcVec><rocnik>${c.insolvency.rocnik}</rocnik><druhStavKonkursu>${c.insolvency.state}</druhStavKonkursu><urlDetailRizeni>https://isir.justice.cz/isir/ueu/evidence_upadcu_detail.do?id=demo</urlDetailRizeni></data><stav><pocetVysledku>1</pocetVysledku></stav>`
    : `<stav><kodChyby>WS2</kodChyby><textChyby>Prázdný výsledek</textChyby></stav>`;
  return `<?xml version="1.0" encoding="UTF-8"?><S:Envelope xmlns:S="http://schemas.xmlsoap.org/soap/envelope/"><S:Body><ns2:getIsirWsCuzkDataResponse xmlns:ns2="http://isirws.cca.cz/types/">${inner}</ns2:getIsirWsCuzkDataResponse></S:Body></S:Envelope>`;
}

export function vatXml(dicDigits: string, c: DemoCompany | null) {
  const flag = c?.vat ?? "NENALEZEN";
  const since = flag === "ANO" ? ' datumZverejneniNespolehlivosti="2025-06-12"' : "";
  return `<?xml version="1.0" encoding="UTF-8"?><soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"><soapenv:Body><StatusNespolehlivyPlatceResponse xmlns="http://adis.mfcr.cz/rozhraniCRPDPH/"><status odpovedGenerovana="2026-11-30" statusCode="0" statusText="OK"/><statusPlatceDPH dic="${dicDigits}" nespolehlivyPlatce="${flag}"${since}/></StatusNespolehlivyPlatceResponse></soapenv:Body></soapenv:Envelope>`;
}
