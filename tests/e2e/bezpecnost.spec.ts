import { expect, test, type Page } from "@playwright/test";
import { totp } from "./helpers/totp";

/** Bezpečnost: hlavičky, CSP bez porušení, CSRF, otevřené přesměrování, podvržené ID, roboti. */

test.describe.configure({ timeout: 120_000 });

function collectCspViolations(page: Page) {
  const violations: string[] = [];
  page.on("console", (m) => {
    if (/Content Security Policy|Refused to (load|execute|connect|frame)/i.test(m.text()))
      violations.push(m.text());
  });
  return violations;
}

test("bezpečnostní hlavičky na stránkách i API", async ({ request }) => {
  for (const path of ["/", "/prihlaseni", "/api/demo/vzory/rozvaha-2025.pdf"]) {
    const res = await request.get(path);
    const h = res.headers();
    expect(h["content-security-policy"], path).toContain("object-src 'none'");
    expect(h["content-security-policy"]).toContain("frame-ancestors 'self'");
    expect(h["strict-transport-security"]).toContain("max-age=");
    expect(h["x-frame-options"]).toBe("SAMEORIGIN");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["permissions-policy"]).toContain("camera=()");
    expect(h["x-powered-by"]).toBeUndefined();
  }
});

test("hlavní stránky běží bez porušení CSP", async ({ page }) => {
  const violations = collectCspViolations(page);
  for (const path of ["/", "/kalkulacka-uveru", "/prihlaseni", "/registrace"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
  }
  await page.goto("/prihlaseni");
  await page.getByRole("button", { name: "Přihlásit se heslem" }).click();
  await page.getByLabel("E-mail").fill("lucie.kralova@demo.cz");
  await page.getByLabel("Heslo").fill("Demo1234!");
  await page.getByRole("button", { name: "Přihlásit se", exact: true }).click();
  await page.waitForURL(/overeni/);
  await page.getByLabel("Kód z ověřovací aplikace").fill(totp("JBSWY3DPEHPK3PXPLUCIEDEMO2FA"));
  await page.getByRole("button", { name: "Ověřit" }).click();
  await page.waitForURL(/\/poradce/);
  await page.waitForLoadState("networkidle");
  expect(violations).toEqual([]);
});

test("CSRF: nahrání dokumentu z cizího webu je odmítnuto", async ({ request }) => {
  const res = await request.post("/api/dokumenty", {
    headers: { origin: "https://zly-web.cz" },
    multipart: { file: { name: "x.csv", mimeType: "text/csv", buffer: Buffer.from("a;b\n1;2\n") } },
  });
  expect(res.status()).toBe(403);
  const noOrigin = await request.fetch("/api/dokumenty", {
    method: "POST",
    headers: { origin: "" },
    data: "x",
  });
  expect([401, 403]).toContain(noOrigin.status());
});

test("otevřené přesměrování po přihlášení nefunguje", async ({ page }) => {
  for (const evil of ["//evil.example", "/%09/evil.example", "https://evil.example"]) {
    await page.goto(`/prihlaseni?next=${encodeURIComponent(evil)}`);
    await page.getByRole("button", { name: "Přihlásit se heslem" }).click();
    await page.getByLabel("E-mail").fill("jana.mala@demo.cz");
    await page.getByLabel("Heslo").fill("Demo1234!");
    await page.getByRole("button", { name: "Přihlásit se", exact: true }).click();
    await page.waitForURL((u) => u.pathname.startsWith("/firma"));
    expect(new URL(page.url()).host).toBe(new URL(page.url()).host);
    expect(page.url()).not.toContain("evil.example");
    await page.context().clearCookies();
  }
});

test("podvržené ID: nepřihlášený ani cizí uživatel se k datům nedostane", async ({
  request,
  page,
}) => {
  const fake = "00000000-0000-4000-8000-000000000000";
  for (const path of [
    `/api/dokumenty/${fake}/stahnout`,
    `/api/balicek/${fake}`,
    "/api/moje-data/export",
    "/api/esg/export",
  ]) {
    const res = await request.get(path, { maxRedirects: 0 });
    expect([401, 403], path).toContain(res.status());
  }
  expect(
    (
      await request.get("/api/soubory/eyJwIjoieCIsImV4cCI6OTk5OTk5OTk5OX0.podvrzeny-podpis")
    ).status(),
  ).toBe(403);
  expect((await request.get("/api/cron/zpracuj-ulohy")).status()).toBe(401);
  expect(
    (
      await request.get("/api/cron/zpracuj-ulohy", { headers: { authorization: "Bearer hádám" } })
    ).status(),
  ).toBe(401);
  // Přihlášená firma a cizí ID → 404, ne cizí data
  await page.goto("/prihlaseni");
  await page.getByRole("button", { name: "Přihlásit se heslem" }).click();
  await page.getByLabel("E-mail").fill("jana.mala@demo.cz");
  await page.getByLabel("Heslo").fill("Demo1234!");
  await page.getByRole("button", { name: "Přihlásit se", exact: true }).click();
  await page.waitForURL(/\/firma/);
  expect((await page.request.get(`/api/balicek/${fake}`, { maxRedirects: 0 })).status()).toBe(404);
  expect(
    (await page.request.get("/api/balicek/../../etc/passwd", { maxRedirects: 0 })).status(),
  ).toBeGreaterThanOrEqual(400);
  await page.goto("/poradce").catch(() => undefined);
  await expect(page).toHaveURL(/\/firma/);
});

test("past na roboty: vyplněné skryté pole nic nevytvoří", async ({ page }) => {
  await page.goto("/registrace");
  await page.waitForLoadState("networkidle");
  const email = `robot-${Date.now()}@demo.cz`;
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Jméno a příjmení").fill("Robot Robotický");
  await page.getByLabel(/Souhlasím se zpracováním/).check();
  await page
    .locator('input[name="web_stranka"]')
    .first()
    .evaluate((el: HTMLInputElement) => (el.value = "http://spam.example"));
  await page.getByRole("button", { name: "Pokračovat" }).click();
  await page.waitForURL(/registrace\/odeslano/);
  await page.goto("/demo/posta");
  await expect(page.locator("li", { hasText: `Pro ${email}` })).toHaveCount(0);
});

test("demo pošta: cizí prohlížeč nevidí přihlašovací odkaz jiného uživatele", async ({
  page,
  browser,
}) => {
  const email = `posta-${Date.now()}@demo.cz`;
  await page.goto("/registrace");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Jméno a příjmení").fill("Pošta Testová");
  await page.getByLabel(/Souhlasím se zpracováním/).check();
  await page.getByRole("button", { name: "Pokračovat" }).click();
  await page.waitForURL(/registrace\/odeslano/);
  await page.goto("/demo/posta");
  await expect(page.locator("li", { hasText: `Pro ${email}` }).first()).toBeVisible();

  const attacker = await (await browser.newContext()).newPage();
  // Útočník zná e-mail a požádá o přihlašovací odkaz – do své pošty ho stejně nedostane.
  await attacker.goto("/prihlaseni");
  await attacker.waitForLoadState("networkidle");
  await attacker.getByLabel("E-mail").fill(email);
  await attacker.getByRole("button", { name: "Poslat přihlašovací odkaz" }).click();
  await attacker.waitForURL(/odeslano/);
  await attacker.goto("/demo/posta");
  await expect(attacker.locator("li", { hasText: `Pro ${email}` })).toHaveCount(0);
  await attacker.context().close();
});

test("registrace existujícího e-mailu neprozradí, že účet existuje", async ({ page }) => {
  await page.goto("/registrace");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("E-mail").fill("petr.novak@demo.cz");
  await page.getByLabel("Jméno a příjmení").fill("Někdo Cizí");
  await page.getByLabel("Chci se přihlašovat heslem").check();
  await page.getByLabel("Heslo").fill("dlouhe-heslo-123");
  await page.getByLabel(/Souhlasím se zpracováním/).check();
  await page.getByRole("button", { name: "Vytvořit účet" }).click();
  await page.waitForURL(/registrace\/odeslano/);
  await expect(page.getByText(/už účet máte/)).toHaveCount(0);
});
