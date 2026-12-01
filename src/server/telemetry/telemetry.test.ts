import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("../db", () => ({ getDb: vi.fn() }));
vi.mock("../email", () => ({ sendEmail: vi.fn() }));
vi.mock("../registries/deps", () => ({ rateLimit: vi.fn(async () => true) }));

describe("upozornění na výpadky", () => {
  it("až od 3 chyb a aspoň poloviny volání", async () => {
    const { shouldAlert } = await import("./monitoring");
    expect(shouldAlert(10, 2)).toBe(false);
    expect(shouldAlert(10, 3)).toBe(false);
    expect(shouldAlert(3, 3)).toBe(true);
    expect(shouldAlert(0, 5)).toBe(true);
  });
});

describe("Sentry (HTTP API, bez SDK)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  it("bez DSN nic neodešle", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { captureMessage } = await import("./sentry");
    expect(await captureMessage("x")).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("odešle obálku na správný endpoint a vyčistí osobní údaje", async () => {
    vi.stubEnv("SENTRY_DSN", "https://abc123@o1.ingest.de.sentry.io/4507");
    vi.stubEnv("APP_ENV", "staging");
    const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const { captureException } = await import("./sentry");
    expect(
      await captureException(new Error("Selhalo pro jana@firma.cz, token=supertajne123"), {
        path: "/api/soubory/eyJabc.sig",
      }),
    ).toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://o1.ingest.de.sentry.io/api/4507/envelope/");
    expect((init.headers as Record<string, string>)["x-sentry-auth"]).toContain(
      "sentry_key=abc123",
    );
    const body = String(init.body);
    expect(body).not.toContain("jana@firma.cz");
    expect(body).not.toContain("supertajne123");
    expect(body).toContain('"environment":"staging"');
    expect(body).toContain("/api/soubory/[token]");
  });
});
