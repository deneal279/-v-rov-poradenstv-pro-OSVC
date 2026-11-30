import { describe, expect, it } from "vitest";
import { demoRegistryFetch } from "./demo-fetch";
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
