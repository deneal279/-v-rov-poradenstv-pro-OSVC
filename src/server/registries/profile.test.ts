import { describe, expect, it } from "vitest";
import { createDemoRegistryFetch, demoRegistryFetch } from "./demo-fetch";
import { lookupCompanyProfile } from "./profile";
import { testDeps } from "./test-utils";

/** Orchestrace přes falešné služby z dema (stejné formáty jako produkce). */
describe("profil firmy", () => {
  it("s.r.o.: ARES + statutáři + DPH + ISIR + sbírka listin", async () => {
    const { deps } = testDeps(demoRegistryFetch);
    const p = await lookupCompanyProfile(deps, "25596641");
    expect(p.ares).toMatchObject({
      status: "ok",
      data: { name: "Pekárna U Mlýna s.r.o.", group: "sro" },
    });
    expect(p.vr).toMatchObject({ status: "ok" });
    expect(p.vat).toMatchObject({ status: "ok", data: { reliability: "spolehlivy" } });
    expect(p.insolvency).toMatchObject({ status: "ok", data: { hasActiveProceeding: false } });
    expect(p.collection).toMatchObject({ applicable: true });
  }, 10_000);

  it("OSVČ v insolvenci; bez statutárů a sbírky listin", async () => {
    const { deps } = testDeps(demoRegistryFetch);
    const p = await lookupCompanyProfile(deps, "11111127");
    expect(p.insolvency).toMatchObject({ status: "ok", data: { hasActiveProceeding: true } });
    expect(p.vr.status).toBe("not_applicable");
    expect(p.collection).toMatchObject({ applicable: false });
  }, 10_000);

  it("výpadek ARES nezastaví kontrolu insolvence", async () => {
    const { deps } = testDeps(demoRegistryFetch);
    const p = await lookupCompanyProfile(deps, "00000019");
    expect(p.ares).toMatchObject({ status: "unavailable" });
    expect(p.insolvency.status).toBe("ok");
    expect(p.collection).toBeNull();
  }, 10_000);

  it("druhý dotaz jde z cache (bez síťových volání)", async () => {
    const { deps, calls } = testDeps(demoRegistryFetch);
    await lookupCompanyProfile(deps, "25596641");
    const before = calls.length;
    await lookupCompanyProfile(deps, "25596641");
    expect(calls.length).toBe(before);
  }, 10_000);
});

describe("demo s živým ARES", () => {
  it("ukázková IČO zůstávají smyšlená, ostatní jdou na skutečný ARES", async () => {
    const live: string[] = [];
    const fakeLive = (async (input: RequestInfo | URL) => {
      live.push(String(input));
      return new Response(JSON.stringify({ ico: "27082440", obchodniJmeno: "Alza.cz a.s." }), {
        status: 200,
      });
    }) as typeof fetch;
    const f = createDemoRegistryFetch(fakeLive);
    const demo = await (await f("https://x/ekonomicke-subjekty/25596641")).json();
    expect(demo.obchodniJmeno).toBe("Pekárna U Mlýna s.r.o.");
    const real = await (await f("https://x/ekonomicke-subjekty/27082440")).json();
    expect(real.obchodniJmeno).toBe("Alza.cz a.s.");
    expect(live).toEqual(["https://x/ekonomicke-subjekty/27082440"]);
  });
});
