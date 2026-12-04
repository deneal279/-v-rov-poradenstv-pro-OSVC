import { describe, expect, it } from "vitest";
import { fetchAresSubject, fetchAresVr, parseAresSubject, parseAresVr } from "./ares";
import { cachedCheck } from "./http";
import { json, testDeps, timeout } from "./test-utils";

// Odpověď ve tvaru ARES v3 (sestaveno podle dokumentovaných názvů polí, data smyšlená).
const subject = {
  ico: "25596641",
  obchodniJmeno: "Pekárna U Mlýna s.r.o.",
  sidlo: {
    nazevObce: "Olomouc",
    nazevUlice: "Mlýnská",
    cisloDomovni: 3,
    psc: 77900,
    textovaAdresa: "Mlýnská 3, 779 00 Olomouc",
  },
  pravniForma: "112",
  datumVzniku: "2011-09-01",
  dic: "CZ25596641",
  czNace: ["10710", "47240"],
  seznamRegistraci: { stavZdrojeVr: "AKTIVNI" },
};

describe("ARES – mapování", () => {
  it("převede odpověď na profil", () => {
    expect(parseAresSubject(subject)).toEqual({
      ico: "25596641",
      name: "Pekárna U Mlýna s.r.o.",
      legalFormCode: "112",
      legalForm: "Společnost s ručením omezeným",
      group: "sro",
      isNaturalPerson: false,
      address: {
        text: "Mlýnská 3, 779 00 Olomouc",
        street: "Mlýnská 3",
        city: "Olomouc",
        zip: "779 00",
      },
      foundedOn: "2011-09-01",
      dissolvedOn: null,
      dic: "CZ25596641",
      nace: ["10710", "47240"],
      inPublicRegister: true,
    });
  });
  it("OSVČ (kód 101) bez DIČ a bez veřejného rejstříku", () => {
    const p = parseAresSubject({
      ico: "87654326",
      obchodniJmeno: "Tomáš Dvořák",
      pravniForma: "101",
      sidlo: { textovaAdresa: "Lipová 7" },
    });
    expect(p.isNaturalPerson).toBe(true);
    expect(p.dic).toBeNull();
    expect(p.inPublicRegister).toBe(false);
  });
  it("neznámý kód právní formy zobrazí kód", () => {
    expect(parseAresSubject({ ...subject, pravniForma: "999" }).legalForm).toBe(
      "Právní forma (kód 999)",
    );
  });
  it("odmítne nesmyslnou odpověď", () => {
    expect(() => parseAresSubject({ foo: 1 })).toThrow();
  });
  it("statutáři: bere aktivní záznam a vynechá vymazané členy", () => {
    const vr = parseAresVr({
      zaznamy: [
        { stavSubjektu: "HISTORICKY", statutarniOrgany: [] },
        {
          stavSubjektu: "AKTIVNI",
          statutarniOrgany: [
            {
              nazevOrganu: "Statutární orgán",
              clenoveOrganu: [
                {
                  fyzickaOsoba: { titulPredJmenem: "Ing.", jmeno: "Jana", prijmeni: "Malá" },
                  funkce: { nazev: "jednatelka" },
                },
                {
                  fyzickaOsoba: { jmeno: "Starý", prijmeni: "Jednatel" },
                  datumVymazu: "2020-01-01",
                },
              ],
            },
            {
              nazevOrganu: "Zrušený orgán",
              datumVymazu: "2019-01-01",
              clenoveOrganu: [{ fyzickaOsoba: { jmeno: "X", prijmeni: "Y" } }],
            },
          ],
        },
      ],
    });
    expect(vr.statutoryBodies).toEqual([
      {
        name: "Statutární orgán",
        members: [{ name: "Ing. Jana Malá", role: "jednatelka", isCompany: false }],
      },
    ]);
  });
});

describe("ARES – dotaz a výpadky", () => {
  it("úspěch", async () => {
    const { deps, calls } = testDeps(async () => json(subject));
    const result = await fetchAresSubject(deps, "25596641");
    expect(result.status).toBe("ok");
    expect(calls[0]).toMatch(/\/ekonomicke-subjekty\/25596641$/);
  });
  it("404 = nenalezeno", async () => {
    const { deps } = testDeps(async () => json({ kod: "NENALEZENO" }, 404));
    expect((await fetchAresSubject(deps, "12345687")).status).toBe("not_found");
  });
  it("timeout a 503 = nedostupné, aplikace pokračuje", async () => {
    const { deps: d1 } = testDeps(timeout);
    expect(
      await cachedCheck(d1, "ares", "1", () => fetchAresSubject(d1, "25596641")),
    ).toMatchObject({ status: "unavailable", reason: "timeout" });
    const { deps: d2 } = testDeps(async () => new Response("x", { status: 503 }));
    expect(
      await cachedCheck(d2, "ares", "1", () => fetchAresSubject(d2, "25596641")),
    ).toMatchObject({ status: "unavailable", reason: "service_down" });
  });
  it("VR: 404 = nenalezeno", async () => {
    const { deps } = testDeps(async () => json({}, 404));
    expect((await fetchAresVr(deps, "25596641")).status).toBe("not_found");
  });
});

describe("ARES – tvary odpovědí ověřené proti živé službě (4. 12. 2026)", () => {
  it("srovná vícenásobné mezery v názvu", () => {
    const s = parseAresSubject({
      ico: "12345687",
      obchodniJmeno: "Ukázka   Mezery  a.s.",
      pravniForma: "121",
    });
    expect(s.name).toBe("Ukázka Mezery a.s.");
    expect(s.group).toBe("as");
  });
  it("funkci člena čte i z clenstvi.funkce", () => {
    const vr = parseAresVr({
      zaznamy: [
        {
          primarniZaznam: true,
          statutarniOrgany: [
            {
              nazevOrganu: "Statutární orgán - představenstvo",
              clenoveOrganu: [
                {
                  clenstvi: { funkce: { nazev: "předseda představenstva" } },
                  fyzickaOsoba: { jmeno: "Jan", prijmeni: "Ukázka" },
                },
              ],
            },
          ],
        },
      ],
    });
    expect(vr.statutoryBodies[0]?.members[0]?.role).toBe("předseda představenstva");
  });
});
