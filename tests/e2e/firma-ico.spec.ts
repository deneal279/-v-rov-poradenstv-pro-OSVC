import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/** Krok IČO → profil firmy z registrů (demo: falešné služby ve formátu skutečných API). */

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
async function axe(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  const summary = r.violations.map((v) => ({
    id: v.id,
    targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")),
  }));
  expect(summary, JSON.stringify(summary, null, 2)).toEqual([]);
}

async function newFirm(page: Page) {
  await page.goto("/registrace");
  await page.waitForLoadState("networkidle");
  await page
    .getByLabel("E-mail")
    .fill(`ico-${Date.now()}-${Math.floor(Math.random() * 1e6)}@demo.cz`);
  await page.getByLabel("Jméno a příjmení").fill("Test Firma");
  await page.getByLabel("Chci se přihlašovat heslem").check();
  await page.getByLabel("Heslo").fill("dlouhe-heslo-123");
  await page.getByLabel(/Souhlasím se zpracováním/).check();
  await page.getByRole("button", { name: "Vytvořit účet" }).click();
  await page.waitForURL(/\/firma\/pruvodce\/ico$/);
  await page.waitForLoadState("networkidle");
}

async function lookup(page: Page, ico: string) {
  await page.getByLabel("IČO vaší firmy").fill(ico);
  await page.getByRole("button", { name: "Načíst údaje" }).click();
  await expect(page.getByRole("heading", { name: "Kontroly v registrech" })).toBeVisible({
    timeout: 15_000,
  });
}

test("s.r.o.: profil se zdroji, oprava údaje, kontroly, účel → dokumenty", async ({ page }) => {
  await newFirm(page);
  await lookup(page, "25596641");
  await expect(page.getByRole("heading", { name: "Pekárna U Mlýna s.r.o." })).toBeVisible();
  await expect(
    page.getByText(/Z registru: ARES, \d{1,2}\.\s\d{1,2}\.\s\d{4}/).first(),
  ).toBeVisible();
  await expect(page.getByText("Společnost s ručením omezeným")).toBeVisible();
  await expect(page.getByText("Jana Malá")).toBeVisible();
  await expect(page.getByText("Bez záznamu v insolvenčním rejstříku")).toBeVisible();
  await expect(page.getByText("Spolehlivý plátce DPH", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /Otevřít sbírku listin/ })).toHaveAttribute(
    "href",
    /ico=25596641/,
  );
  await axe(page);

  await page.getByRole("button", { name: "Opravit: Sídlo" }).click();
  await page.getByLabel("Sídlo").fill("Mlýnská 5, 779 00 Olomouc");
  await page.getByRole("button", { name: "Uložit opravu" }).click();
  await expect(page.getByText("Mlýnská 5, 779 00 Olomouc")).toBeVisible();
  await expect(page.getByText(/Zadali jste: opraveno/)).toBeVisible();

  await page.getByLabel(/smím jednat/).check();
  await page.getByRole("button", { name: "Údaje sedí, pokračovat" }).click();
  await page.waitForURL(/\/firma\/pruvodce\/ucel$/);
  await page.waitForLoadState("networkidle");
  await axe(page);
  await page.locator(`input[name="purpose"][value="stroje"]`).check({ force: true });
  await page
    .getByLabel("Popište to jednou dvěma větami")
    .fill("Nová pec, zvýší kapacitu pekárny o třetinu.");
  await page.getByLabel("Kolik potřebujete?").fill("1500000");
  await page.getByRole("button", { name: "Pokračovat k podkladům" }).click();
  await page.waitForURL(/\/firma\/pruvodce\/dokumenty$/);
  await expect(page.getByText("Rozvaha za poslední 2 roky")).toBeVisible();
  await expect(page.getByText("1 500 000 Kč", { exact: false })).toBeVisible();
});

test("OSVČ v insolvenci: srozumitelné varování, tok přes daňové přiznání, spotřebitelský účel → poradce", async ({
  page,
}) => {
  await newFirm(page);
  await lookup(page, "11111127");
  await expect(
    page.getByText("Firma je v insolvenčním rejstříku – poradce vás bude kontaktovat"),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /Otevřít sbírku listin/ })).toHaveCount(0);
  await expect(page.getByText("Statutární orgán")).toHaveCount(0);
  await page.getByLabel("Paušální daň (měsíční platba)").check();
  await expect(page.getByText(/Přiznání se nepodává/)).toBeVisible();
  await axe(page);
  await page.getByLabel(/smím jednat/).check();
  await page.getByRole("button", { name: "Údaje sedí, pokračovat" }).click();
  await page.waitForURL(/\/firma\/pruvodce\/ucel$/);
  await page.waitForLoadState("networkidle");
  await page.locator(`input[name="purpose"][value="jine"]`).check({ force: true });
  await page
    .getByLabel("Popište to jednou dvěma větami")
    .fill("Potřebuji peníze na dovolenou s rodinou.");
  await page.getByLabel("Kolik potřebujete?").fill("150000");
  await page.getByRole("button", { name: "Pokračovat k podkladům" }).click();
  await page.waitForURL(/\/firma\/pruvodce\/posouzeni$/);
  await expect(page.getByRole("heading", { name: "Tohle s vámi probere poradce" })).toBeVisible();
  await expect(page.getByText("Posoudí poradce")).toBeVisible();
  await axe(page);
  // Automaticky dál nepustí
  await page.goto("/firma/pruvodce/dokumenty").catch(() => undefined);
  await expect(page).toHaveURL(/posouzeni/);
});

test("a.s.: nespolehlivý plátce DPH a výpadek ISIR – aplikace pokračuje", async ({ page }) => {
  await newFirm(page);
  await lookup(page, "45274649");
  await expect(page.getByText("Karel Horák")).toBeVisible();
  await expect(page.getByText("Firma je vedená jako nespolehlivý plátce DPH")).toBeVisible();
  await expect(page.getByText("Insolvenční rejstřík teď neodpovídá")).toBeVisible();
  await page.getByLabel(/smím jednat/).check();
  await page.getByRole("button", { name: "Údaje sedí, pokračovat" }).click();
  await page.waitForURL(/\/firma\/pruvodce\/ucel$/);
});

test("výpadek ARES: ruční vyplnění a pokračování", async ({ page }) => {
  await newFirm(page);
  await lookup(page, "00000019");
  await expect(page.getByText("Registr ARES teď neodpovídá")).toBeVisible();
  await page.getByLabel("Obchodní jméno").fill("Ruční firma s.r.o.");
  await page.getByLabel("Sídlo").fill("Hlavní 1, 110 00 Praha");
  await page.getByLabel(/smím jednat/).check();
  await page.getByRole("button", { name: "Údaje sedí, pokračovat" }).click();
  await page.waitForURL(/\/firma\/pruvodce\/ucel$/);
  await expect(page.getByText("Ruční firma s.r.o.")).toBeVisible();
});

test("neplatné IČO odmítne ještě před dotazem", async ({ page }) => {
  await newFirm(page);
  await page.getByLabel("IČO vaší firmy").fill("12345678");
  await page.getByRole("button", { name: "Načíst údaje" }).click();
  await expect(page.getByText("Tohle IČO neexistuje")).toBeVisible();
});
