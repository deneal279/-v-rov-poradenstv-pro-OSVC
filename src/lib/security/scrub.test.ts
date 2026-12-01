import { describe, expect, it } from "vitest";
import { describeError, scrub, scrubSentryEvent } from "./scrub";

describe("čištění logů", () => {
  it("odstraní osobní údaje a tajemství", () => {
    const out = scrub(
      "Uživatel jana.mala@firma.cz, tel. +420 777 123 456, RČ 805412/1234, účet 19-123456789/0100, IBAN CZ65 0800 0000 1920 0014 5399, klíč sk-ant-api03-abcdefghijklmnop, token=abcdef123456",
    );
    for (const leak of [
      "jana.mala@firma.cz",
      "777 123 456",
      "805412/1234",
      "123456789/0100",
      "CZ65 0800",
      "sk-ant-api03",
      "abcdef123456",
    ])
      expect(out).not.toContain(leak);
    expect(out).toContain("[e-mail]");
  });
  it("IČO a běžný text nechá", () => {
    expect(scrub("Firma IČO 27074358, dokument rozvaha-2025.pdf")).toBe(
      "Firma IČO 27074358, dokument rozvaha-2025.pdf",
    );
  });
  it("zkrátí dlouhé zprávy a z chyby nevezme stack", () => {
    expect(scrub("x".repeat(900)).length).toBeLessThanOrEqual(501);
    const e = new Error("Selhalo pro petr@demo.cz");
    expect(describeError(e)).toBe("Error: Selhalo pro [e-mail]");
  });
  it("Sentry událost bez cookies, těla, uživatele a tokenů v URL", () => {
    const ev = scrubSentryEvent({
      message: "chyba pro a@b.cz",
      user: { email: "a@b.cz" },
      request: {
        cookies: "s=1",
        data: "{heslo}",
        headers: { cookie: "x", authorization: "Bearer y", "user-agent": "z" },
        url: "https://app.cz/api/soubory/eyJabc.podpis",
      },
      exception: { values: [{ value: "token: supertajne123" }] },
    });
    expect(ev).toMatchObject({
      message: "chyba pro [e-mail]",
      request: { headers: { "user-agent": "z" }, url: "https://app.cz/api/soubory/[token]" },
    });
    expect(ev.user).toBeUndefined();
    expect(ev.request?.cookies).toBeUndefined();
    expect(ev.exception?.values?.[0].value).not.toContain("supertajne");
  });
});
