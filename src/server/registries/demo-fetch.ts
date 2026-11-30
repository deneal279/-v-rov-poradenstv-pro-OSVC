import {
  aresSubjectJson,
  aresVrJson,
  DEMO_COMPANIES,
  demoCompany,
  isirXml,
  vatXml,
} from "./demo-fixtures";

/** DEMO: falešný fetch, který odpovídá jako skutečné služby (včetně zpoždění a simulovaných výpadků). */
export const demoRegistryFetch: typeof fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  await new Promise((resolve) => setTimeout(resolve, 250 + Math.random() * 350));
  const json = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
  const xml = (data: string) =>
    new Response(data, { status: 200, headers: { "content-type": "text/xml; charset=utf-8" } });

  const aresMatch = url.match(/ekonomicke-subjekty(-vr)?\/(\d{8})$/);
  if (aresMatch) {
    const ico = aresMatch[2];
    const company = demoCompany(ico);
    if (company.outage?.includes("ares"))
      return new Response("Service Unavailable", { status: 503 });
    return aresMatch[1] ? json(aresVrJson(ico, company)) : json(aresSubjectJson(ico, company));
  }
  const body = typeof init?.body === "string" ? init.body : "";
  if (url.includes("isir")) {
    const ico = body.match(/<ic>(\d+)<\/ic>/)?.[1] ?? "";
    const company = demoCompany(ico);
    if (company.outage?.includes("isir"))
      throw Object.assign(new Error("timeout"), { name: "TimeoutError" });
    return xml(isirXml(ico, company));
  }
  if (url.includes("rozhraniCRPDPH")) {
    const digits = body.match(/<roz:dic>(\d+)<\/roz:dic>/)?.[1] ?? "";
    const company =
      Object.entries(DEMO_COMPANIES).find(([, c]) => c.dic?.replace("CZ", "") === digits)?.[1] ??
      (digits.length === 8 ? demoCompany(digits) : null);
    return xml(vatXml(digits, company));
  }
  return new Response("Not Found", { status: 404 });
};
