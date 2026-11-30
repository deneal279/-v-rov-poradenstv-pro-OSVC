import { XMLParser } from "fast-xml-parser";
import { fetchWithTimeout } from "./http";
import { RegistryError, type CheckOutcome, type RegistryDeps } from "./types";

/**
 * Insolvenční rejstřík – webová služba ISIR_CUZK_WS (online dotaz podle IČ).
 * Popis služby: isir.justice.cz → „Popis ISIR_CUZK_WS (verze 1.13)“ (z vývojového prostředí nedostupný).
 * Endpoint, operace a prvky ověřeny proti open-source klientovi (@czagents/isir, ověřeno proti živé službě 04/2026).
 * [OVĚŘIT] podmínky užití služby a limity (nenalezeny); hodnoty druhStavKonkursu.
 */
export const ISIR_ENDPOINT =
  process.env.ISIR_CUZK_WS_URL ?? "https://isir.justice.cz:8443/isir_cuzk_ws/IsirWsCuzkService";
const TYPES_NS = "http://isirws.cca.cz/types/";
const TIMEOUT_MS = 6_000;

export type InsolvencyProceeding = {
  caseNumber: string;
  state: string | null;
  detailUrl: string | null;
};
export type InsolvencyResult = {
  hasActiveProceeding: boolean;
  proceedings: InsolvencyProceeding[];
};

export function buildIsirRequest(ico: string) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <tns:getIsirWsCuzkDataRequest xmlns:tns="${TYPES_NS}">
      <ic>${ico.replace(/\D/g, "")}</ic>
      <maxPocetVysledku>10</maxPocetVysledku>
      <filtrAktualniRizeni>T</filtrAktualniRizeni>
    </tns:getIsirWsCuzkDataRequest>
  </soap:Body>
</soap:Envelope>`;
}

const parser = new XMLParser({
  removeNSPrefix: true,
  parseTagValue: false,
  isArray: (name) => name === "data",
});

export function parseIsirResponse(xml: string): InsolvencyResult {
  let tree: Record<string, unknown>;
  try {
    tree = parser.parse(xml);
  } catch {
    throw new RegistryError("parse", "ISIR vrátil neplatné XML");
  }
  const body = (tree.Envelope as { Body?: Record<string, unknown> } | undefined)?.Body;
  if (!body) throw new RegistryError("parse", "Chybí SOAP Body");
  if (body.Fault) throw new RegistryError("service_down", "SOAP Fault");
  const response = body.getIsirWsCuzkDataResponse as
    { stav?: { kodChyby?: string }; data?: Array<Record<string, string>> } | undefined;
  if (!response) throw new RegistryError("parse", "Chybí getIsirWsCuzkDataResponse");
  const code = response.stav?.kodChyby;
  // WS2 = prázdný výsledek (žádné řízení) – není to chyba.
  if (code && code !== "WS2") throw new RegistryError("service_down", `ISIR kód chyby ${code}`);
  const proceedings = (response.data ?? []).map((d) => ({
    caseNumber: [
      d.cisloSenatu,
      d.druhVec ?? "INS",
      d.bcVec && d.rocnik ? `${d.bcVec}/${d.rocnik}` : null,
    ]
      .filter(Boolean)
      .join(" "),
    state: d.druhStavKonkursu ?? null,
    detailUrl: d.urlDetailRizeni ?? null,
  }));
  return { hasActiveProceeding: proceedings.length > 0, proceedings };
}

export async function checkInsolvency(
  deps: RegistryDeps,
  ico: string,
): Promise<CheckOutcome<InsolvencyResult>> {
  const checkedAt = deps.now().toISOString();
  const response = await fetchWithTimeout(
    deps,
    ISIR_ENDPOINT,
    {
      method: "POST",
      headers: { "content-type": "text/xml; charset=utf-8", SOAPAction: '""' },
      body: buildIsirRequest(ico),
    },
    TIMEOUT_MS,
  );
  const text = await response.text();
  if (!response.ok)
    throw new RegistryError(
      response.status >= 500 ? "service_down" : "http",
      `ISIR HTTP ${response.status}`,
    );
  return { status: "ok", data: parseIsirResponse(text), checkedAt };
}
