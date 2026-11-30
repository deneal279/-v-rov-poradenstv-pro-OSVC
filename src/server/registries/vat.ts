import { XMLParser } from "fast-xml-parser";
import { createSemaphore, fetchWithTimeout } from "./http";
import { RegistryError, type CheckOutcome, type RegistryDeps } from "./types";

/**
 * Registr plátců DPH – webová služba MFČR „rozhraniCRPDPH“ (spolehlivost plátců).
 * Dokumentace: adisspr.mfcr.cz/pmd/dokumentace/webove-sluzby-spolehlivost-platcu (z vývojového prostředí nedostupná).
 * Podmínky dle MFČR (převzato z dostupných citací, [OVĚŘIT]): max. 2 000 dotazů/h, 10 000/24 h,
 * max. 4 paralelní dotazy, odstávka neděle 3:00–4:00, aktualizace dat denně 0:00–0:10.
 * [OVĚŘIT] zda se DIČ posílá bez předpony „CZ“ (používáme bez předpony; jeden open-source klient ji posílá).
 */
export const DPH_ENDPOINT =
  process.env.DPH_WS_URL ??
  "https://adisrws.mfcr.cz/adistc/axis2/services/rozhraniCRPDPH.rozhraniCRPDPHSOAP";
const NS = "http://adis.mfcr.cz/rozhraniCRPDPH/";
const TIMEOUT_MS = 5_000;
const limit = createSemaphore(2);

export type VatResult = {
  reliability: "spolehlivy" | "nespolehlivy" | "nenalezen";
  unreliableSince: string | null;
};

export function dicDigits(dic: string) {
  return dic.toUpperCase().replace(/^CZ/, "").replace(/\D/g, "");
}

export function buildVatRequest(dic: string) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:roz="${NS}">
  <soapenv:Body>
    <roz:StatusNespolehlivyPlatceRequest>
      <roz:dic>${dicDigits(dic)}</roz:dic>
    </roz:StatusNespolehlivyPlatceRequest>
  </soapenv:Body>
</soapenv:Envelope>`;
}

const parser = new XMLParser({
  removeNSPrefix: true,
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  parseAttributeValue: false,
  parseTagValue: false,
  isArray: (name) => name === "statusPlatceDPH",
});

export function parseVatResponse(xml: string, dic: string): VatResult {
  let tree: Record<string, unknown>;
  try {
    tree = parser.parse(xml);
  } catch {
    throw new RegistryError("parse", "Neplatné XML");
  }
  const body = (tree.Envelope as { Body?: Record<string, unknown> } | undefined)?.Body;
  if (!body) throw new RegistryError("parse", "Chybí SOAP Body");
  if (body.Fault) throw new RegistryError("service_down", "SOAP Fault");
  const response = body.StatusNespolehlivyPlatceResponse as
    | { status?: Record<string, string>; statusPlatceDPH?: Array<Record<string, string>> }
    | undefined;
  if (!response) throw new RegistryError("parse", "Chybí StatusNespolehlivyPlatceResponse");
  // statusCode: 0 = OK; jinak chyba integrity / odstávka / nedostupnost.
  if (String(response.status?.["@_statusCode"] ?? "") !== "0")
    throw new RegistryError("service_down", `statusCode ${response.status?.["@_statusCode"]}`);
  const digits = dicDigits(dic);
  const entry = (response.statusPlatceDPH ?? []).find(
    (e) => dicDigits(String(e["@_dic"] ?? "")) === digits,
  );
  const flag = entry?.["@_nespolehlivyPlatce"] ?? "NENALEZEN";
  return {
    reliability: flag === "ANO" ? "nespolehlivy" : flag === "NE" ? "spolehlivy" : "nenalezen",
    unreliableSince: entry?.["@_datumZverejneniNespolehlivosti"] ?? null,
  };
}

export async function checkVatPayer(
  deps: RegistryDeps,
  dic: string | null,
): Promise<CheckOutcome<VatResult>> {
  const checkedAt = deps.now().toISOString();
  if (!dic)
    return {
      status: "not_applicable",
      reason: "Firma podle ARES nemá DIČ – není plátce DPH.",
      checkedAt,
    };
  return limit(async () => {
    const response = await fetchWithTimeout(
      deps,
      DPH_ENDPOINT,
      {
        method: "POST",
        headers: {
          "content-type": "text/xml; charset=utf-8",
          SOAPAction: `${NS}getStatusNespolehlivyPlatce`,
        },
        body: buildVatRequest(dic),
      },
      TIMEOUT_MS,
    );
    const text = await response.text();
    if (!response.ok)
      throw new RegistryError(
        response.status >= 500 ? "service_down" : "http",
        `MFČR HTTP ${response.status}`,
      );
    return { status: "ok" as const, data: parseVatResponse(text, dic), checkedAt };
  });
}
