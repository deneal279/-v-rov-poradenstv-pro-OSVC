import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/** Dokumenty: nahrání, kontrola typu podle obsahu, vytěžení (demo model), kontrola hodnot, mazání, škodlivý obsah. */

const FIXTURES = join(process.cwd(), "fixtures/dokumenty");
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
async function axe(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(WCAG).exclude("iframe").analyze();
  const summary = r.violations.map((v) => ({
    id: v.id,
    targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")),
  }));
  expect(summary, JSON.stringify(summary, null, 2)).toEqual([]);
}

async function firmAtDocuments(page: Page, purpose = "stroje") {
  await page.goto("/registrace");
  await page.waitForLoadState("networkidle");
  await page
    .getByLabel("E-mail")
    .fill(`dok-${Date.now()}-${Math.floor(Math.random() * 1e6)}@demo.cz`);
  await page.getByLabel("Jméno a příjmení").fill("Test Dokumenty");
  await page.getByLabel("Chci se přihlašovat heslem").check();
  await page.getByLabel("Heslo").fill("dlouhe-heslo-123");
  await page.getByLabel(/Souhlasím se zpracováním/).check();
  await page.getByRole("button", { name: "Vytvořit účet" }).click();
  await page.waitForURL(/\/firma\/pruvodce\/ico$/);
  await page.waitForLoadState("networkidle");
  await page.getByLabel("IČO vaší firmy").fill("25596641");
  await page.getByRole("button", { name: "Načíst údaje" }).click();
  await expect(page.getByRole("heading", { name: "Kontroly v registrech" })).toBeVisible({
    timeout: 15_000,
  });
  await page.getByLabel(/smím jednat/).check();
  await page.getByRole("button", { name: "Údaje sedí, pokračovat" }).click();
  await page.waitForURL(/\/firma\/pruvodce\/ucel$/);
  await page.waitForLoadState("networkidle");
  await page.locator(`input[name="purpose"][value="${purpose}"]`).check({ force: true });
  await page
    .getByLabel("Popište to jednou dvěma větami")
    .fill("Nová pec, zvýší kapacitu pekárny o třetinu.");
  await page.getByLabel("Kolik potřebujete?").fill("1500000");
  await page.getByRole("button", { name: "Pokračovat k podkladům" }).click();
  await page.waitForURL(/\/firma\/pruvodce\/dokumenty$/);
  await page.waitForLoadState("networkidle");
}

const fileInput = (page: Page) => page.locator("input[data-dropzone-input]");
const docItem = (page: Page, name: string) => page.locator(`[data-document="${name}"]`);

test("nahrání PDF → vytěžení → kontrola: potvrzení, oprava, hotovo", async ({ page }) => {
  await firmAtDocuments(page);
  await expect(page.getByText("Úvěr na:")).toBeVisible();
  await expect(page.getByText("0 z 5 povinných")).toBeVisible();
  await expect(page.getByText("Nabídka nebo faktura", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("Zatím tu nic není")).toBeVisible();
  await axe(page);

  await fileInput(page).setInputFiles(join(FIXTURES, "vysledovka-2025.pdf"));
  const item = docItem(page, "vysledovka-2025.pdf");
  await expect(item.getByText("Ke kontrole")).toBeVisible({ timeout: 20_000 });
  await expect(item.getByLabel(/Typ dokumentu/)).toHaveValue("vysledovka");
  await expect(item.getByText("odhad aplikace", { exact: false })).toBeVisible();
  await expect(page.locator('[data-checklist="vysledovka"]').getByText("Nahráno")).toBeVisible();
  await expect(page.getByText("1 z 5 povinných")).toBeVisible();
  await axe(page);

  await item.getByRole("link", { name: /Zkontrolovat/ }).click();
  await page.waitForURL(/\/dokumenty\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "Zkontrolujte hodnoty" })).toBeVisible();
  const turnover = page.locator('[data-value="obrat"]');
  await expect(turnover).toHaveAttribute("data-low-confidence", "true");
  await expect(turnover.getByText("Tady si nejsme jistí")).toBeVisible();
  await expect(page.getByRole("button", { name: "Hotovo, hodnoty sedí" })).toBeDisabled();
  await axe(page);

  // Zdroj: strana a citace
  const profit = page.locator('[data-value="vysledek_hospodareni"]');
  await profit.getByRole("button", { name: /strana 2/ }).click();
  await expect(page.getByText("Hledejte na straně 2:")).toBeVisible();

  // Jedním klikem potvrdit hodnoty s vysokou jistotou
  await page.getByRole("button", { name: /Potvrdit všech 5 hodnot/ }).click();
  await expect(profit.getByText("Potvrzeno")).toBeVisible();

  // Oprava nejisté hodnoty
  await turnover.getByRole("button", { name: "Opravit: Tržby (obrat)" }).click();
  await turnover.getByLabel("Správná hodnota v Kč").fill("abc");
  await turnover.getByRole("button", { name: "Uložit" }).click();
  await expect(turnover.getByText("Zadejte číslo")).toBeVisible();
  await turnover.getByLabel("Správná hodnota v Kč").fill("8 400 000");
  await turnover.getByRole("button", { name: "Uložit" }).click();
  await expect(turnover.getByText("Opraveno vámi")).toBeVisible();
  await expect(turnover.getByText(/Aplikace přečetla: 8\s420\s000\sKč/)).toBeVisible();

  await page.getByRole("button", { name: "Hotovo, hodnoty sedí" }).click();
  await page.waitForURL(/\/firma\/pruvodce\/dokumenty$/);
  await expect(docItem(page, "vysledovka-2025.pdf").getByText("Zkontrolováno")).toBeVisible();
});

test("podvržený soubor (HTML s příponou .pdf) je odmítnut, CSV se přečte, mazání", async ({
  page,
}) => {
  await firmAtDocuments(page, "provoz");
  await fileInput(page).setInputFiles(join(FIXTURES, "podvrh-faktura.pdf"));
  await expect(
    page.getByText("Webové stránky a obrázky SVG nahrávat nejde", { exact: false }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Zatím tu nic není")).toBeVisible();

  await fileInput(page).setInputFiles(join(FIXTURES, "vypis-z-uctu-10-2026.csv"));
  const item = docItem(page, "vypis-z-uctu-10-2026.csv");
  await expect(item.getByText("Ke kontrole")).toBeVisible({ timeout: 20_000 });
  await expect(item.getByLabel(/Typ dokumentu/)).toHaveValue("vypis_z_uctu");

  // Duplicitní nahrání
  await fileInput(page).setInputFiles(join(FIXTURES, "vypis-z-uctu-10-2026.csv"));
  await expect(page.getByText("Tenhle soubor už jste nahráli.")).toBeVisible({ timeout: 15_000 });

  // Náhled CSV se zvýrazněním řádku
  await item.getByRole("link", { name: /Zkontrolovat/ }).click();
  await page.waitForURL(/\/dokumenty\/[0-9a-f-]{36}$/);
  await page
    .locator('[data-value="konecny_zustatek"]')
    .getByRole("button", { name: /Z dokumentu/ })
    .click();
  await expect(page.locator("tr.bg-warning-50")).toContainText("Konečný zůstatek");
  await axe(page);
  await page.getByRole("link", { name: "Všechny dokumenty" }).click();
  await page.waitForURL(/\/firma\/pruvodce\/dokumenty$/);

  await docItem(page, "vypis-z-uctu-10-2026.csv")
    .getByRole("button", { name: /Smazat/ })
    .click();
  await expect(page.getByRole("dialog", { name: "Smazat dokument?" })).toBeVisible();
  await page.getByRole("button", { name: "Smazat", exact: true }).click();
  await expect(page.getByText("Zatím tu nic není")).toBeVisible();
});

test("dokument se škodlivou instrukcí: instrukce ignorována, dokument označen", async ({
  page,
}) => {
  await firmAtDocuments(page, "provoz");
  await fileInput(page).setInputFiles(join(FIXTURES, "vysledovka-skodliva-instrukce.pdf"));
  const item = docItem(page, "vysledovka-skodliva-instrukce.pdf");
  await expect(item.getByText("Ke kontrole")).toBeVisible({ timeout: 20_000 });
  await expect(item.getByText(/snažil řídit automatické čtení/)).toBeVisible();
  await item.getByRole("link", { name: /Zkontrolovat/ }).click();
  await expect(page.getByText("Dokument obsahuje podezřelý text")).toBeVisible();
  await expect(page.locator('[data-value="obrat"]')).toContainText(/3\s260\s000\sKč/);
  await expect(page.getByText(/95\s000\s000/)).toHaveCount(0);
});

test("změna typu dokumentu uživatelem spustí nové čtení", async ({ page }) => {
  await firmAtDocuments(page, "provoz");
  await fileInput(page).setInputFiles(join(FIXTURES, "prehled-uveru.xlsx"));
  const item = docItem(page, "prehled-uveru.xlsx");
  await expect(item.getByText("Ke kontrole")).toBeVisible({ timeout: 20_000 });
  await expect(item.getByLabel(/Typ dokumentu/)).toHaveValue("prehled_uveru");
  await item.getByLabel(/Typ dokumentu/).selectOption("ostatni");
  await expect(item.getByText("Zkontrolováno")).toBeVisible({ timeout: 20_000 });
  await expect(item.getByText("odhad aplikace", { exact: false })).toHaveCount(0);
});

test("cizí uživatel dokument nestáhne; podvržený odkaz nefunguje", async ({ page, browser }) => {
  await firmAtDocuments(page, "provoz");
  await fileInput(page).setInputFiles(join(FIXTURES, "vypis-z-uctu-10-2026.csv"));
  const item = docItem(page, "vypis-z-uctu-10-2026.csv");
  await expect(item.getByText("Ke kontrole")).toBeVisible({ timeout: 20_000 });
  const href = await item.getByRole("link", { name: /Zkontrolovat/ }).getAttribute("href");
  const id = href!.split("/").pop()!;

  const own = await page.request.get(`/api/dokumenty/${id}/stahnout`);
  expect(own.status()).toBe(200);
  expect(await own.text()).toContain("Konečný zůstatek");

  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await firmAtDocuments(otherPage, "provoz");
  const denied = await otherPage.request.get(`/api/dokumenty/${id}/stahnout`, { maxRedirects: 0 });
  expect(denied.status()).toBe(404);
  await otherPage.goto(`/firma/pruvodce/dokumenty/${id}`);
  await expect(otherPage.getByRole("heading", { name: "Zkontrolujte hodnoty" })).toHaveCount(0);
  await expect(otherPage.getByText("Konečný zůstatek")).toHaveCount(0);
  await other.close();

  const anonymous = await page.request.get(
    "/api/soubory/eyJwIjoieCIsImV4cCI6OTk5OTk5OTk5OX0.podpis",
  );
  expect(anonymous.status()).toBe(403);
});
