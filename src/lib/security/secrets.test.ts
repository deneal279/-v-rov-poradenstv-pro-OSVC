import { afterEach, describe, expect, it, vi } from "vitest";

describe("veřejné záložní tajemství demo režimu se v produkci nepoužije (SEC-03)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });
  it("produkční běh bez vlastního klíče odmítne podepsat session", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DEMO_MODE", "true");
    vi.stubEnv("DEMO_SESSION_SECRET", "");
    const { signSession } = await import("@/lib/session-token");
    expect(() =>
      signSession({ uid: "x", email: "a@b.cz", role: "admin", aal: "aal2", exp: 9e9 } as never),
    ).toThrow(/32 znaků/);
  });
  it("s vlastním dlouhým klíčem funguje a cizí podpis neprojde", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DEMO_SESSION_SECRET", "x".repeat(40));
    const { signSession, verifySession } = await import("@/lib/session-token");
    const token = signSession({
      uid: "x",
      email: "a@b.cz",
      role: "firma",
      aal: "aal1",
      exp: Date.now() / 1000 + 60,
    } as never);
    expect(verifySession(token)?.role).toBe("firma");
    const [body] = token.split(".");
    const forged = Buffer.from(
      JSON.stringify({ uid: "x", email: "a@b.cz", role: "admin", aal: "aal2", exp: 9e9 }),
    ).toString("base64url");
    expect(verifySession(`${forged}.${token.split(".")[1]}`)).toBeNull();
    expect(verifySession(`${body}.podpis`)).toBeNull();
  });
});
