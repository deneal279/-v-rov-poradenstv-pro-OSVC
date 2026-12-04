import { describe, expect, it } from "vitest";
import { cachedCheck } from "./http";
import { testDeps, timeout, xml } from "./test-utils";
import { buildVatRequest, checkVatPayer, dicDigits, parseVatResponse } from "./vat";

const response = (attrs: string, statusCode = "0") =>
  `<?xml version="1.0"?><soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"><soapenv:Body><StatusNespolehlivyPlatceResponse xmlns="http://adis.mfcr.cz/rozhraniCRPDPH/"><status odpovedGenerovana="2026-11-30" statusCode="${statusCode}" statusText="OK"/><statusPlatceDPH ${attrs}/></StatusNespolehlivyPlatceResponse></soapenv:Body></soapenv:Envelope>`;

describe("Registr DPH – spolehlivost plátce", () => {
  it("DIČ se posílá jen jako číslice", () => {
    expect(dicDigits("cz 25596641")).toBe("25596641");
    expect(buildVatRequest("CZ25596641")).toContain("<roz:dic>25596641</roz:dic>");
  });
  it("NE = spolehlivý, ANO = nespolehlivý s datem, NENALEZEN", () => {
    expect(
      parseVatResponse(response('dic="25596641" nespolehlivyPlatce="NE"'), "CZ25596641"),
    ).toEqual({ reliability: "spolehlivy", unreliableSince: null });
    expect(
      parseVatResponse(
        response(
          'dic="45271003" nespolehlivyPlatce="ANO" datumZverejneniNespolehlivosti="2025-06-12"',
        ),
        "CZ45271003",
      ),
    ).toEqual({
      reliability: "nespolehlivy",
      unreliableSince: "2025-06-12",
    });
    expect(
      parseVatResponse(response('dic="1" nespolehlivyPlatce="NENALEZEN"'), "CZ1"),
    ).toMatchObject({ reliability: "nenalezen" });
  });
  it("odpověď s předponou CZ v atributu se také spáruje", () => {
    expect(
      parseVatResponse(response('dic="CZ25596641" nespolehlivyPlatce="NE"'), "25596641")
        .reliability,
    ).toBe("spolehlivy");
  });
  it("statusCode ≠ 0 (odstávka) = výpadek", () => {
    expect(() =>
      parseVatResponse(response('dic="25596641" nespolehlivyPlatce="NE"', "2"), "CZ25596641"),
    ).toThrow();
  });
  it("bez DIČ = netýká se", async () => {
    const { deps, calls } = testDeps(timeout);
    expect(await checkVatPayer(deps, null)).toMatchObject({ status: "not_applicable" });
    expect(calls).toHaveLength(0);
  });
  it("timeout → nedostupné; při vyčerpaném limitu se služba vůbec nevolá", async () => {
    const { deps } = testDeps(timeout);
    expect(
      await cachedCheck(deps, "dph", "CZ1", () => checkVatPayer(deps, "CZ25596641")),
    ).toMatchObject({ status: "unavailable", reason: "timeout" });
    const limited = testDeps(async () => xml(response('dic="25596641" nespolehlivyPlatce="NE"')), {
      allow: false,
    });
    expect(
      await cachedCheck(limited.deps, "dph", "CZ1", () =>
        checkVatPayer(limited.deps, "CZ25596641"),
      ),
    ).toMatchObject({ reason: "rate_limited" });
    expect(limited.calls).toHaveLength(0);
  });
});
