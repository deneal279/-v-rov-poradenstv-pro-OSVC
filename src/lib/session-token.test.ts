import { beforeAll, describe, expect, it } from "vitest";
import { safeNext, signSession, verifySession } from "./session-token";

beforeAll(() => {
  process.env.DEMO_SESSION_SECRET = "test-secret-dostatecne-dlouhy-pro-hmac-32";
});

describe("demo session token", () => {
  const payload = {
    uid: "u1",
    email: "a@b.cz",
    role: "firma" as const,
    aal: "aal1" as const,
    exp: Date.now() / 1000 + 60,
  };
  it("podepíše a ověří", () => {
    expect(verifySession(signSession(payload))).toEqual(payload);
  });
  it("odmítne podvržený obsah (např. změnu role)", () => {
    const [, sig] = signSession(payload).split(".");
    const forged = Buffer.from(JSON.stringify({ ...payload, role: "admin" })).toString("base64url");
    expect(verifySession(`${forged}.${sig}`)).toBeNull();
  });
  it("odmítne prošlý token", () => {
    expect(verifySession(signSession({ ...payload, exp: Date.now() / 1000 - 1 }))).toBeNull();
  });
});

describe("safeNext", () => {
  it("povolí jen relativní cesty", () => {
    expect(safeNext("/firma/pruvodce/ico", "/")).toBe("/firma/pruvodce/ico");
    expect(safeNext("https://zly.web", "/")).toBe("/");
    expect(safeNext("//zly.web", "/")).toBe("/");
    expect(safeNext("/\\zly.web", "/")).toBe("/");
    expect(safeNext(null, "/firma")).toBe("/firma");
  });
});
