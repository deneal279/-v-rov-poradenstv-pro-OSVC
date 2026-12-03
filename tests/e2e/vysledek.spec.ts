import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { totp } from "./helpers/totp";

/** Výsledek připravenosti (demo: Pekárna Svoboda s potvrzenými podklady) a pravidla v administraci. */

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
async function axe(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  const summary = r.violations.map((v) => ({
    id: v.id,
    targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")),
  }));
  expect(summary, JSON.stringify(summary, null, 2)).toEqual([]);
}

async function login(page: Page, email: string) {
  await page.goto("/prihlaseni");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Přihlásit se heslem" }).click();
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Heslo").fill("Demo1234!");
  await page.getByRole("button", { name: "Přihlásit se", exact: true }).click();
  await page.waitForURL(/\/(firma|poradce|admin)|\/prihlaseni\/(overeni|nastaveni-overeni)/);
}

test("výsledek: skóre, rozpětí, upozornění, tři karty, shrnutí, detail, akce", async ({ page }) => {
  await login(page, "martina.svobodova@demo.cz");
  await page.goto("/firma/pruvodce/dokumenty");
  await page.getByRole("link", { name: "Spočítat připravenost" }).click();
  await page.waitForURL(/\/firma\/pruvodce\/vysledek$/);

  await expect(page.getByText("Krok 4 z 5")).toBeVisible();
  await expect(page.getByRole("img", { name: /Skóre připravenosti: \d+ ze 100/ })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByTestId("rozpeti")).toContainText("Kč");
  await expect(page.getByText(/Požadujete 1\s500\s000\sKč/)).toBeVisible();
  await expect(page.getByText("Je to odhad, ne nabídka úvěru")).toBeVisible();
  for (const h of ["Co je dobře", "Co chybí", "Co doporučujeme"])
    await expect(page.getByRole("heading", { name: h })).toBeVisible();
  await expect(page.getByTestId("produkty")).toContainText("Investiční úvěr");
  await expect(page.getByTestId("vysvetleni")).toContainText("ne o nabídku banky");
  await expect(
    page.getByRole("heading", { name: "Co zlepšit, seřazeno podle dopadu" }),
  ).toBeVisible();
  await expect(page.locator('[data-improvement="liquidity"]')).toBeVisible();

  await page.getByText("Jak jsme počítali (pro zvídavé)").click();
  await expect(page.getByRole("region", { name: "Kritéria skóre" })).toBeVisible();
  await expect(page.getByText("Provozní výsledek hospodaření + odpisy")).toBeVisible();
  await expect(page.getByText(/Zdroj: Výkaz zisku a ztráty 2025, str\. 1/).first()).toBeVisible();
  await expect(page.getByRole("region", { name: "Rozpětí podle splatnosti" })).toBeVisible();
  await axe(page);

  await page.getByRole("button", { name: "Co to znamená: DSCR?" }).click();
  await expect(page.getByText(/Krytí dluhové služby/)).toBeVisible();
  await page.keyboard.press("Escape");

  await expect(page.getByRole("link", { name: "Probrat s poradcem" })).toBeVisible();
  await page.getByRole("link", { name: "Připravit balíček pro banku" }).click();
  await page.waitForURL(/\/firma\/pruvodce\/balicek$/);
  await expect(page.getByRole("heading", { name: "Připravte balíček pro banku" })).toBeVisible();

  // Po výpočtu vede přihlášení rovnou na výsledek
  await page.goto("/firma");
  await page.waitForURL(/\/firma\/pruvodce\/vysledek$/);
});

test("bez potvrzených čísel výsledek nepočítá a pošle na dokumenty", async ({ page }) => {
  await page.goto("/registrace");
  await page.waitForLoadState("networkidle");
  await page
    .getByLabel("E-mail")
    .fill(`vys-${Date.now()}-${Math.floor(Math.random() * 1e6)}@demo.cz`);
  await page.getByLabel("Jméno a příjmení").fill("Test Výsledek");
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
  await page.locator(`input[name="purpose"][value="provoz"]`).check({ force: true });
  await page.getByLabel("Popište to jednou dvěma větami").fill("Zásoby na sezónu.");
  await page.getByLabel("Kolik potřebujete?").fill("500000");
  await page.getByRole("button", { name: "Pokračovat k podkladům" }).click();
  await page.waitForURL(/\/firma\/pruvodce\/dokumenty$/);
  await expect(page.getByRole("button", { name: "Spočítat připravenost" })).toBeDisabled();
  await page.goto("/firma/pruvodce/vysledek");
  await expect(page.getByText("Zatím nemáme potvrzená čísla")).toBeVisible();
  await expect(page.getByRole("link", { name: "Přejít na dokumenty" })).toBeVisible();
  await axe(page);
});

test("admin: pravidla s náhledem na vzorové firmy, neplatná pravidla odmítne, koncept a publikace", async ({
  page,
}) => {
  await login(page, "admin@demo.cz");
  await page.getByLabel("Kód z ověřovací aplikace").fill(totp("MFRGGZDFMZTWQ2LKADMINDEMO2FA"));
  await page.getByRole("button", { name: "Ověřit" }).click();
  await expect(page).not.toHaveURL(/\/prihlaseni\//);
  await page.goto("/admin/pravidla");
  await expect(page.getByRole("heading", { name: "Pravidla výpočtu" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Dopad pravidel na vzorové firmy" })).toContainText(
    "Firma v insolvenci",
  );
  await axe(page);

  const textarea = page.getByLabel("Pravidla (JSON)");
  const json = await textarea.inputValue();
  const config = JSON.parse(json);
  config.criteria[0].weight = config.criteria[0].weight + 10;
  await textarea.fill(JSON.stringify(config, null, 2));
  await page.getByRole("button", { name: "Uložit jako koncept" }).click();
  await expect(page.getByText(/Součet vah musí být 100/)).toBeVisible();

  await textarea.fill("{ neplatný json");
  await page.getByRole("button", { name: "Uložit jako koncept" }).click();
  await expect(page.getByText(/není platný JSON/)).toBeVisible();

  // Platný koncept (stejné hodnoty) → publikace; výsledky firem se nezmění
  await textarea.fill(json);
  await page.getByLabel(/Poznámka ke změně/).fill("Test E2E – beze změny hodnot");
  await page.getByRole("button", { name: "Uložit jako koncept" }).click();
  await expect(page.getByText(/Koncept verze \d+ uložen/)).toBeVisible();
  const publish = page.getByRole("button", { name: /Publikovat verzi \d+/ }).first();
  await publish.click();
  await expect(page.getByRole("button", { name: /Publikovat verzi/ })).toHaveCount(0);
});
