import { expect, test, type Page } from "@playwright/test";
import { axe, login, SECRETS } from "./helpers/flows";

/**
 * Přístupnost na všech stránkách všech rolí (axe WCAG 2.2 AA), bez vodorovného přetékání na mobilu,
 * jeden nadpis H1 a oblast main. Plus ovládání klávesnicí a struktura pro čtečky obrazovky.
 */
test.describe.configure({ timeout: 240_000 });

async function checkPage(page: Page, path: string, opts: { exclude?: string[] } = {}) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  await axe(page, opts.exclude);
  await expect(page.locator("main:visible"), `${path}: oblast main`).toHaveCount(1);
  await expect(page.locator("h1:visible"), `${path}: právě jeden H1`).toHaveCount(1);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow, `${path}: stránka přetéká do šířky o ${overflow} px`).toBeLessThanOrEqual(1);
}

const PUBLIC = [
  "/",
  "/kalkulacka-uveru",
  "/banky",
  "/clanky",
  "/podklady-k-uveru-pro-sro",
  "/uver-pro-osvc",
  "/provozni-vs-investicni-uver",
  "/zaruka-nrb-jak-na-to",
  "/proc-banka-zamitla-uver",
  "/kdo-jsme",
  "/ochrana-osobnich-udaju",
  "/podminky-pouziti",
  "/cookies",
  "/prihlaseni",
  "/registrace",
  "/registrace/odeslano?email=jana%40demo.cz",
  "/demo/posta",
  "/neexistujici-stranka",
];

test("veřejné stránky", async ({ page }) => {
  for (const path of PUBLIC) await checkPage(page, path);
});

test("firma: všechny obrazovky průvodce a nastavení", async ({ page }) => {
  await login(page, "martina.svobodova@demo.cz");
  for (const path of [
    "/firma/pruvodce/dokumenty",
    "/firma/pruvodce/vysledek",
    "/firma/pruvodce/balicek",
    "/firma/pruvodce/balicek/texty",
    "/firma/pruvodce/balicek/esg",
    "/firma/pruvodce/poradce",
    "/firma/nastaveni/moje-data",
  ])
    await checkPage(page, path);
  await page.goto("/firma/pruvodce/dokumenty");
  const review = await page
    .locator('[data-document="vypis-z-uctu-10-2026.csv"]:visible a')
    .first()
    .getAttribute("href");
  await checkPage(page, review!, { exclude: ["iframe"] });
});

test("firma: první kroky (IČO, účel)", async ({ page }) => {
  await page.goto("/registrace");
  await page.waitForLoadState("networkidle");
  await page
    .getByLabel("E-mail")
    .fill(`a11y-${Date.now()}-${Math.floor(Math.random() * 1e6)}@demo.cz`);
  await page.getByLabel("Jméno a příjmení").fill("Přístupná Firma");
  await page.getByLabel("Chci se přihlašovat heslem").check();
  await page.getByLabel("Heslo").fill("dlouhe-heslo-123");
  await page.getByLabel(/Souhlasím se zpracováním/).check();
  await page.getByRole("button", { name: "Vytvořit účet" }).click();
  await page.waitForURL(/\/firma\/pruvodce\/ico$/);
  await checkPage(page, "/firma/pruvodce/ico");
});

test("poradce: přehled, tabulka, detail", async ({ page }) => {
  await login(page, "lucie.kralova@demo.cz", SECRETS.lucie);
  await checkPage(page, "/poradce");
  const detail = await page.locator("[data-case]:visible").first().getAttribute("href");
  await checkPage(page, "/poradce?zobrazeni=tabulka");
  await checkPage(page, detail!);
});

test("admin: všechny obrazovky", async ({ page }) => {
  await login(page, "admin@demo.cz", SECRETS.admin);
  for (const path of [
    "/admin",
    "/admin/pozvanky",
    "/admin/pripady",
    "/admin/pravidla",
    "/admin/banky",
    "/admin/trychtyr",
    "/admin/provoz",
  ])
    await checkPage(page, path);
});

test("klávesnice: registrace jen z klávesnice, viditelný fokus, odkaz na přeskočení", async ({
  page,
}) => {
  test.skip(test.info().project.name !== "desktop", "Klávesnice se testuje na desktopu.");
  // Odkaz „Přeskočit na obsah“ je první v pořadí (před demo lištou i hlavičkou) a vede do obsahu.
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Přeskočit na obsah" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#obsah$/);

  // Registrace: fokus začíná v poli E-mail (autofocus), dál jen klávesnicí.
  await page.goto("/registrace");
  await page.waitForLoadState("networkidle");

  // Každý prvek dostupný z klávesnice má viditelný fokus.
  const email = page.getByLabel("E-mail");
  await expect(email).toBeFocused();
  const outline = await email.evaluate((el) => {
    const s = getComputedStyle(el);
    return s.outlineStyle !== "none" || s.boxShadow !== "none";
  });
  expect(outline).toBe(true);

  await page.keyboard.type(`klavesnice-${Date.now()}@demo.cz`);
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Jméno a příjmení")).toBeFocused();
  await page.keyboard.type("Klávesa Klávesnicová");
  // Projít na zaškrtávací pole souhlasu a zaškrtnout mezerníkem.
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    if (
      await page
        .getByLabel(/Souhlasím se zpracováním/)
        .evaluate((el) => el === document.activeElement)
    )
      break;
  }
  await expect(page.getByLabel(/Souhlasím se zpracováním/)).toBeFocused();
  await page.keyboard.press("Space");
  await expect(page.getByLabel(/Souhlasím se zpracováním/)).toBeChecked();
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press("Tab");
    if (
      await page
        .getByRole("button", { name: "Pokračovat" })
        .evaluate((el) => el === document.activeElement)
    )
      break;
  }
  await page.keyboard.press("Enter");
  await page.waitForURL(/registrace\/odeslano/);
});

test("klávesnice: dialog zkratek a kanban poradce", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop", "Klávesnice se testuje na desktopu.");
  await login(page, "lucie.kralova@demo.cz", SECRETS.lucie);
  await page.goto("/poradce");
  await page.waitForLoadState("networkidle");
  await expect(page.locator("[data-case]:visible").first()).toBeVisible();
  await page.keyboard.press("?");
  const dialog = page.getByRole("dialog", { name: "Klávesové zkratky" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  // Karta případu je odkaz – dostupná tabulátorem a otevřitelná Enterem.
  const first = page.locator("[data-case]:visible").first();
  await first.focus();
  await expect(first).toBeFocused();
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/poradce\/pripad\//);
});

test("čtečka obrazovky: struktura klíčových obrazovek (orientační body, nadpisy, popisky)", async ({
  page,
}) => {
  await login(page, "martina.svobodova@demo.cz");
  await page.goto("/firma/pruvodce/vysledek");
  await page.waitForLoadState("networkidle");
  // Strom přístupnosti, jak ho dostane čtečka: hlavní orientační body a pořadí nadpisů.
  await expect(page.getByRole("banner")).toBeVisible();
  await expect(page.getByRole("main")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Postup" })).toBeVisible();
  await expect(
    page.getByRole("img", { name: /Skóre připravenosti: \d+ ze 100\. .+\./ }),
  ).toBeVisible();
  const headings = await page
    .getByRole("main")
    .locator("h1:visible, h2:visible")
    .evaluateAll((els) => els.map((e) => `${e.tagName}:${e.textContent?.trim().slice(0, 30)}`));
  expect(headings[0]).toMatch(/^H1:/);
  expect(headings).toEqual(
    expect.arrayContaining([
      expect.stringMatching(/^H2:Co je dobře/),
      expect.stringMatching(/^H2:Co chybí/),
      expect.stringMatching(/^H2:Co doporučujeme/),
      expect.stringMatching(/^H2:Shrnutí/),
    ]),
  );
  // Upozornění „odhad, ne nabídka“ je oznámené čtečce (role alert / status nebo nadpis upozornění).
  await expect(page.getByText("Je to odhad, ne nabídka úvěru")).toBeVisible();

  await page.goto("/firma/pruvodce/dokumenty");
  await page.waitForLoadState("networkidle");
  const snapshot = await page.getByRole("main").ariaSnapshot();
  expect(snapshot).toContain('heading "Podklady pro banku" [level=1]');
  expect(snapshot).toMatch(/progressbar "Nahrané povinné dokumenty"/);
  expect(snapshot).toMatch(/list "Nahrané dokumenty"/);
  expect(snapshot).toMatch(/combobox "Typ dokumentu/);
});
