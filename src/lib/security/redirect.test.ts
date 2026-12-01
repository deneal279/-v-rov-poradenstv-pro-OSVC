import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/session-token";

describe("bezpečné přesměrování po přihlášení (open redirect)", () => {
  it.each(["/firma", "/poradce/pripad/1?x=2#y", "/firma/pruvodce/ico"])("povolí %s", (p) =>
    expect(safeNext(p, "/x")).toBe(p),
  );
  it.each([
    "https://evil.cz",
    "//evil.cz",
    "/\\evil.cz",
    "/\t/evil.cz",
    "/\n/evil.cz",
    "/ /evil.cz",
    "\\\\evil.cz",
    "javascript:alert(1)",
    "/%09/evil.cz?" + "a".repeat(600),
    "",
    null,
  ])("odmítne %j", (p) => expect(safeNext(p as string | null, "/x")).toBe("/x"));
  it("procentem kódované lomítko zůstane cestou v aplikaci", () => {
    expect(safeNext("/%2F%2Fevil.cz", "/x")).toBe("/%2F%2Fevil.cz");
  });
});
