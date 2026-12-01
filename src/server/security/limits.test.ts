import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const hits = new Map<string, number>();
vi.mock("../registries/deps", () => ({
  rateLimit: async (bucket: string, limit: number) => {
    const n = (hits.get(bucket) ?? 0) + 1;
    hits.set(bucket, n);
    return n <= limit;
  },
}));

describe("limity pokusů (SEC-01)", () => {
  beforeEach(() => {
    hits.clear();
    vi.unstubAllEnvs();
  });
  it("2FA: po 5 pokusech za 5 minut další zamítne", async () => {
    const { allow } = await import("./limits");
    const results = [];
    for (let i = 0; i < 7; i++) results.push(await allow("totp_user", "uzivatel-1"));
    expect(results).toEqual([true, true, true, true, true, false, false]);
    expect(await allow("totp_user", "uzivatel-2")).toBe(true);
  });
  it("přihlášení: klíč je bez ohledu na velikost písmen (Jana@ = jana@)", async () => {
    const { allow } = await import("./limits");
    for (let i = 0; i < 10; i++)
      await allow("login_email", i % 2 ? "Jana@demo.cz" : "jana@DEMO.cz");
    expect(await allow("login_email", "jana@demo.cz")).toBe(false);
  });
  it("neznámá IP se nepočítá (nesdílí se jeden kbelík pro všechny)", async () => {
    const { allow } = await import("./limits");
    for (let i = 0; i < 100; i++) expect(await allow("login_ip", null)).toBe(true);
  });
  it("past na roboty", async () => {
    const { isBot } = await import("./limits");
    const f = new FormData();
    expect(isBot(f)).toBe(false);
    f.set("web_stranka", "http://spam");
    expect(isBot(f)).toBe(true);
  });
});
