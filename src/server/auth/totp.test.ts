import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { base32Decode, base32Encode, generateTotpSecret, totpCode, verifyTotp } from "./totp";

describe("TOTP (RFC 6238)", () => {
  // Referenční vektor z RFC 6238 (SHA-1, tajemství "12345678901234567890")
  const secret = base32Encode(Buffer.from("12345678901234567890"));
  it("odpovídá testovacím vektorům RFC 6238", () => {
    expect(totpCode(secret, 59_000)).toBe("287082");
    expect(totpCode(secret, 1_111_111_109_000)).toBe("081804");
    expect(totpCode(secret, 1_234_567_890_000)).toBe("005924");
  });
  it("ověří kód s tolerancí ±30 s a odmítne jiný", () => {
    const s = generateTotpSecret();
    const now = Date.now();
    expect(verifyTotp(s, totpCode(s, now - 30_000), now)).toBe(true);
    expect(verifyTotp(s, totpCode(s, now - 120_000), now)).toBe(false);
    expect(verifyTotp(s, "abc", now)).toBe(false);
  });
  it("base32 tam a zpět", () => {
    const buffer = Buffer.from("ahoj světe");
    expect(base32Decode(base32Encode(buffer)).equals(buffer)).toBe(true);
  });
});

describe("jednorázovost kódu (SEC-25)", () => {
  it("vrátí časový krok kódu; stejný kód v dalším okně patří ke stejnému kroku", async () => {
    const { matchTotpStep, totpCode } = await import("./totp");
    const secret = "JBSWY3DPEHPK3PXP";
    const t = Date.UTC(2026, 11, 1, 10, 0, 0);
    const code = totpCode(secret, t);
    const step = matchTotpStep(secret, code, t);
    expect(step).toBe(Math.floor(t / 30_000));
    // Za 30 s je kód stále platný (tolerance) – ale krok je stejný, takže server ho podruhé odmítne.
    expect(matchTotpStep(secret, code, t + 30_000)).toBe(step);
    expect(matchTotpStep(secret, code, t + 120_000)).toBeNull();
    expect(matchTotpStep(secret, "12345", t)).toBeNull();
  });
});
