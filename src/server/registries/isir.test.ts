import { describe, expect, it } from "vitest";
import { cachedCheck } from "./http";
import { buildIsirRequest, checkInsolvency, parseIsirResponse } from "./isir";
import { testDeps, timeout, xml } from "./test-utils";

const envelope = (inner: string) =>
  `<?xml version="1.0"?><S:Envelope xmlns:S="http://schemas.xmlsoap.org/soap/envelope/"><S:Body><ns2:getIsirWsCuzkDataResponse xmlns:ns2="http://isirws.cca.cz/types/">${inner}</ns2:getIsirWsCuzkDataResponse></S:Body></S:Envelope>`;

describe("ISIR – insolvenční rejstřík", () => {
  it("dotaz obsahuje IČO a filtr aktuálních řízení", () => {
    const request = buildIsirRequest("11111127");
    expect(request).toContain("<ic>11111127</ic>");
    expect(request).toContain("<filtrAktualniRizeni>T</filtrAktualniRizeni>");
    expect(request).toContain("getIsirWsCuzkDataRequest");
  });
  it("WS2 = žádné řízení (není to chyba)", () => {
    expect(
      parseIsirResponse(
        envelope("<stav><kodChyby>WS2</kodChyby><textChyby>Prázdný výsledek</textChyby></stav>"),
      ),
    ).toEqual({
      hasActiveProceeding: false,
      proceedings: [],
    });
  });
  it("nalezené řízení", () => {
    const result = parseIsirResponse(
      envelope(
        "<data><ic>11111127</ic><cisloSenatu>41</cisloSenatu><druhVec>INS</druhVec><bcVec>1234</bcVec><rocnik>2025</rocnik><druhStavKonkursu>ODDLUZENI</druhStavKonkursu><urlDetailRizeni>https://isir.justice.cz/x</urlDetailRizeni></data>",
      ),
    );
    expect(result).toEqual({
      hasActiveProceeding: true,
      proceedings: [
        {
          caseNumber: "41 INS 1234/2025",
          state: "ODDLUZENI",
          detailUrl: "https://isir.justice.cz/x",
        },
      ],
    });
  });
  it("jiný kód chyby a SOAP Fault = výpadek, ne „bez insolvence“", () => {
    expect(() => parseIsirResponse(envelope("<stav><kodChyby>WS1</kodChyby></stav>"))).toThrow();
    expect(() =>
      parseIsirResponse(
        `<S:Envelope xmlns:S="x"><S:Body><S:Fault><faultstring>chyba</faultstring></S:Fault></S:Body></S:Envelope>`,
      ),
    ).toThrow();
  });
  it("timeout → nedostupné; výsledek se necachuje dlouho", async () => {
    const { deps, store } = testDeps(timeout);
    const result = await cachedCheck(deps, "isir", "11111127", () =>
      checkInsolvency(deps, "11111127"),
    );
    expect(result).toMatchObject({ status: "unavailable", reason: "timeout" });
    expect(store.size).toBe(1);
  });
  it("úspěšný dotaz přes HTTP", async () => {
    const { deps } = testDeps(async () => xml(envelope("<stav><kodChyby>WS2</kodChyby></stav>")));
    expect(await checkInsolvency(deps, "25596641")).toMatchObject({
      status: "ok",
      data: { hasActiveProceeding: false },
    });
  });
});
