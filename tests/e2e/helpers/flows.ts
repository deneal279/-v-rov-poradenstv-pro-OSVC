import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { totp } from "./totp";

/** Sdílené kroky E2E testů (demo režim, smyšlená data). */

export const FIXTURES = join(process.cwd(), "fixtures/dokumenty");
export const SECRETS = {
  lucie: "JBSWY3DPEHPK3PXPLUCIEDEMO2FA",
  jan: "KRSXG5DFON2GKZLUJANDEMO2FAXY",
  admin: "MFRGGZDFMZTWQ2LKADMINDEMO2FA",
};
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

export async function axe(page: Page, exclude: string[] = []) {
  let builder = new AxeBuilder({ page }).withTags(WCAG);
  for (const e of exclude) builder = builder.exclude(e);
  const r = await builder.analyze();
  const summary = r.violations.map((v) => ({
    id: v.id,
    targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")),
  }));
  expect(summary, `${page.url()}\n${JSON.stringify(summary, null, 2)}`).toEqual([]);
}

export async function login(page: Page, email: string, secret?: string) {
  await page.goto("/prihlaseni");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Přihlásit se heslem" }).click();
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Heslo").fill("Demo1234!");
  await page.getByRole("button", { name: "Přihlásit se", exact: true }).click();
  if (secret) {
    await page.waitForURL(/overeni/);
    await page.getByLabel("Kód z ověřovací aplikace").fill(totp(secret));
    await page.getByRole("button", { name: "Ověřit" }).click();
    await expect(page).not.toHaveURL(/\/prihlaseni\//);
  } else await page.waitForURL(/\/(firma|poradce|admin)/);
}

/** Nahraje fiktivní dokument a potvrdí všechny přečtené hodnoty. */
export async function uploadAndConfirm(page: Page, file: string) {
  await page.locator("input[data-dropzone-input]").setInputFiles(join(FIXTURES, file));
  const item = page.locator(`[data-document="${file}"]:visible`);
  await expect(item.getByText("Ke kontrole")).toBeVisible({ timeout: 30_000 });
  await item.getByRole("link", { name: /Zkontrolovat/ }).click();
  await page.waitForURL(/\/dokumenty\/[0-9a-f-]{36}$/);
  await expect(page.locator("span.break-all:visible", { hasText: file })).toBeVisible();
  const sedi = page.locator('button[aria-label^="Sedí:"]:visible');
  for (let n = await sedi.count(); n > 0; n--) {
    await page.locator('button[aria-label^="Sedí:"]:not([disabled]):visible').first().click();
    await expect(sedi).toHaveCount(n - 1, { timeout: 15_000 });
  }
  await page.getByRole("button", { name: "Hotovo, hodnoty sedí" }).click();
  await page.waitForURL(/\/firma\/pruvodce\/dokumenty$/);
}
