import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { totp } from "./helpers/totp";

/** Aplikace poradce: přehled (kanban/tabulka), detail, rychlé akce, úkoly, poznámky, obchod, spotřebitelský účel, matice. */

test.describe.configure({ mode: "serial", timeout: 120_000 });
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
async function axe(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  const summary = r.violations.map((v) => ({
    id: v.id,
    targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")),
  }));
  expect(summary, JSON.stringify(summary, null, 2)).toEqual([]);
}
async function login(page: Page, email: string, secret: string) {
  await page.goto("/prihlaseni");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Přihlásit se heslem" }).click();
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Heslo").fill("Demo1234!");
  await page.getByRole("button", { name: "Přihlásit se", exact: true }).click();
  await page.waitForURL(/overeni/);
  await page.getByLabel("Kód z ověřovací aplikace").fill(totp(secret));
  await page.getByRole("button", { name: "Ověřit" }).click();
  await expect(page).not.toHaveURL(/\/prihlaseni\//);
}
const LUCIE = "JBSWY3DPEHPK3PXPLUCIEDEMO2FA";
const card = (page: Page, name: string) => page.locator(`[data-case="${name}"]:visible`);
const open = async (page: Page, name: string) => {
  await page.goto((await card(page, name).getAttribute("href"))!);
  await page.waitForURL(/\/poradce\/pripad\//);
};
/** Testy, které mění sdílená demo data, běží jen na desktopu (mobil a desktop sdílí databázi). */
const desktopOnly = () =>
  test.skip(test.info().project.name !== "desktop", "Mění sdílená demo data – jen desktop.");

test("přehled: kanban, lhůty, hledání, tabulka, zkratky, tmavý režim", async ({ page }) => {
  await login(page, "lucie.kralova@demo.cz", LUCIE);
  await page.goto("/poradce");
  for (const col of ["Nový", "Kontrola", "Podáno v bance", "Schváleno / Zamítnuto", "Načerpáno"])
    await expect(page.getByRole("heading", { name: new RegExp(`^${col} \\d+$`) })).toBeVisible();
  await expect(card(page, "Kavárna U Mostu s.r.o.")).toContainText("čeká déle než 2 dní");
  await expect(card(page, "Ondřej Vlček")).toContainText("Spotřebitelský účel?");
  await expect(card(page, "Stavby Horák a.s.")).toContainText("Úkol po termínu");
  await axe(page);

  await page.keyboard.press("/");
  await expect(page.getByLabel("Hledat firmu nebo IČO")).toBeFocused();
  await page.keyboard.type("kavarna");
  await expect(page.locator("[data-case]:visible")).toHaveCount(1);
  await page.getByLabel("Hledat firmu nebo IČO").fill("");
  await page.getByRole("button", { name: /Po lhůtě/ }).click();
  await expect(card(page, "Kavárna U Mostu s.r.o.")).toBeVisible();
  await expect(card(page, "Truhlářství Dub s.r.o.")).toHaveCount(0);
  await page.getByRole("button", { name: /Po lhůtě/ }).click();

  await page.locator("body").click();
  await page.keyboard.press("v");
  await expect(page).toHaveURL(/zobrazeni=tabulka/);
  await expect(
    page
      .getByRole("table", { name: "Případy poradce" })
      .or(page.locator("[data-case]:visible").first()),
  ).toBeVisible();
  await axe(page);

  await page.keyboard.press("?");
  await expect(page.getByRole("dialog", { name: "Klávesové zkratky" })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Tmavý režim" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await axe(page);
  await page.getByRole("button", { name: "Světlý režim" }).click();
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", "dark");
});

test("detail: čísla, dokumenty, úkoly, poznámky, obchod, rychlá akce s důvodem, audit", async ({
  page,
}) => {
  desktopOnly();
  await login(page, "lucie.kralova@demo.cz", LUCIE);
  await page.goto("/poradce");
  await open(page, "Elektro Novotný s.r.o.");
  await expect(
    page.getByRole("heading", { name: "Elektro Novotný s.r.o.", level: 1 }),
  ).toBeVisible();
  for (const h of [
    "Přehled firmy a požadavku",
    "Čísla ze zdrojů",
    "Návrh poskytovatelů",
    "Evidence obchodu",
    "Úkoly",
    "Poznámky",
  ])
    await expect(page.getByRole("heading", { name: h })).toBeVisible();
  await expect(page.locator('[data-provider="Ukázkový leasing"]')).toContainText("Vhodný");
  await axe(page);

  await page.keyboard.press("n");
  await expect(page.getByLabel(/Nová interní poznámka/)).toBeFocused();
  await page.keyboard.type("Klient volal, dodá smlouvy do pátku.");
  await page.getByRole("button", { name: "Přidat poznámku" }).click();
  await expect(page.getByText("Klient volal, dodá smlouvy do pátku.")).toBeVisible();

  await page.getByLabel("Nový úkol").fill("Zavolat bance B");
  await page.getByLabel("Termín").fill("2026-12-03");
  await page.getByRole("button", { name: "Přidat úkol" }).click();
  await expect(page.locator('[data-task="Zavolat bance B"]')).toBeVisible();
  await page.getByRole("checkbox", { name: "Hotovo: Zavolat bance B" }).click();
  await expect(page.getByRole("checkbox", { name: "Hotovo: Zavolat bance B" })).toHaveAttribute(
    "aria-checked",
    "true",
  );

  await page
    .getByLabel("Poskytovatel", { exact: true })
    .selectOption({ label: "Ukázkový leasing" });
  await page.getByLabel("Produkt", { exact: true }).selectOption("leasing");
  await page.getByLabel("Částka úvěru (Kč)").fill("1 200 000");
  await page.getByLabel("Provize (Kč)").fill("12000");
  await page.getByRole("button", { name: "Uložit obchod" }).click();
  await expect(page.getByText("Obchod uložen.")).toBeVisible();

  await page.getByRole("button", { name: "Vyžádat doplnění" }).click();
  await expect(page.getByRole("dialog", { name: "Vyžádat doplnění" })).toBeVisible();
  await axe(page);
  await page.getByLabel("Důvod").fill("Pošlete prosím leasingové smlouvy.");
  await page.getByRole("button", { name: "Potvrdit" }).click();
  await expect(page.getByText("Stav změněn. Klient dostane e-mail.")).toBeVisible();
  await expect(page.getByText("„Pošlete prosím leasingové smlouvy.“")).toBeVisible();
  await page.getByText(/Audit – kdo případ viděl a měnil/).click();
  await expect(page.getByText(/case\.view/).first()).toBeVisible();
});

test("možný spotřebitelský účel: povinné rozhodnutí se zdůvodněním", async ({ page }) => {
  desktopOnly();
  await login(page, "lucie.kralova@demo.cz", LUCIE);
  await page.goto("/poradce");
  await open(page, "Ondřej Vlček");
  const box = page.getByTestId("spotrebitelsky-ucel");
  await expect(box).toContainText("auto pro rodinu");
  await axe(page);
  await box.getByLabel(/Podnikatelský účel/).check();
  await box.getByRole("button", { name: "Uložit rozhodnutí" }).click();
  await expect(box.getByText("Zdůvodnění musí mít aspoň 10 znaků.")).toBeVisible();
  await box
    .getByLabel(/Zdůvodnění/)
    .fill("Ověřeno telefonicky: dodávka pro instalatérské zakázky.");
  await box.getByRole("button", { name: "Uložit rozhodnutí" }).click();
  await expect(page.getByText(/Rozhodnuto: podnikatelský účel/)).toBeVisible();
  await expect(page.getByTestId("spotrebitelsky-ucel")).toHaveCount(0);
  await expect(page.getByText(/Podnikatelský – Ověřeno telefonicky/)).toBeVisible();
});

test("nepřiřazený poradce detail cizího případu nevidí", async ({ page, browser }) => {
  await login(page, "lucie.kralova@demo.cz", LUCIE);
  await page.goto("/poradce");
  await open(page, "Truhlářství Dub s.r.o.");
  const url = page.url();
  const other = await (await browser.newContext()).newPage();
  await login(other, "jan.horak@demo.cz", "KRSXG5DFON2GKZLUJANDEMO2FAXY");
  await other.goto(url);
  await expect(other.getByRole("heading", { name: "Truhlářství Dub s.r.o." })).toHaveCount(0);
  await expect(other.getByText("Tahle stránka neexistuje")).toBeVisible();
});

test("admin: matice poskytovatelů – přidání, validace, úprava", async ({ page }) => {
  desktopOnly();
  await login(page, "admin@demo.cz", "MFRGGZDFMZTWQ2LKADMINDEMO2FA");
  await page.goto("/admin/banky");
  await expect(page.locator('[data-provider-row="Ukázková banka A"]')).toBeVisible();
  await axe(page);
  const name = `Testovací banka ${Date.now()}`;
  await page.getByLabel("Název").fill(name);
  await page.getByLabel(/Minimální částka/).fill("2000000");
  await page.getByLabel(/Maximální částka/).fill("1000000");
  await page.getByRole("button", { name: "Přidat poskytovatele" }).click();
  await expect(page.getByText("Maximum musí být větší než minimum.")).toBeVisible();
  await page.getByLabel(/Maximální částka/).fill("9000000");
  await page.getByRole("checkbox", { name: "Investiční úvěr" }).check();
  await page.getByRole("checkbox", { name: "Rozvaha" }).check();
  await page.getByRole("button", { name: "Přidat poskytovatele" }).click();
  await expect(page.getByText(`Uloženo: ${name}.`)).toBeVisible();
  await expect(page.locator(`[data-provider-row="${name}"]`)).toContainText("Rozvaha");
});

test("mobil: detail případu jen pro čtení (přístupnost)", async ({ page }) => {
  await login(page, "lucie.kralova@demo.cz", LUCIE);
  await page.goto("/poradce");
  await open(page, "Autoservis Rychlý s.r.o.");
  await expect(
    page.getByRole("heading", { name: "Autoservis Rychlý s.r.o.", level: 1 }),
  ).toBeVisible();
  await expect(page.getByText("Banka A slíbila odpověď do konce měsíce.")).toBeVisible();
  await axe(page);
});
