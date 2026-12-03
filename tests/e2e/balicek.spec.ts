import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { totp } from "./helpers/totp";

/** Balíček: texty, ESG, verze PDF, předání poradci se souhlasem, stav případu, e-mail, přístup poradce. */

test.describe.configure({ timeout: 240_000 });
const FIX = join(process.cwd(), "fixtures/dokumenty");
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
async function axe(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(WCAG).exclude("iframe").analyze();
  const summary = r.violations.map((v) => ({
    id: v.id,
    targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")),
  }));
  expect(summary, JSON.stringify(summary, null, 2)).toEqual([]);
}

async function firmWithConfirmedDocs(page: Page) {
  const email = `bal-${Date.now()}-${Math.floor(Math.random() * 1e6)}@demo.cz`;
  await page.goto("/registrace");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Jméno a příjmení").fill("Eva Balíčková");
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
  await page.locator(`input[name="purpose"][value="stroje"]`).check({ force: true });
  await page
    .getByLabel("Popište to jednou dvěma větami")
    .fill("Nová etážová pec, zvýší kapacitu o třetinu.");
  await page.getByLabel("Kolik potřebujete?").fill("1500000");
  await page.getByRole("button", { name: "Pokračovat k podkladům" }).click();
  await page.waitForURL(/\/firma\/pruvodce\/dokumenty$/);
  await page.waitForLoadState("networkidle");

  for (const file of [
    "vysledovka-2025.pdf",
    "vysledovka-2024.pdf",
    "rozvaha-2025.pdf",
    "nabidka-pec.pdf",
  ]) {
    await page.locator("input[data-dropzone-input]").setInputFiles(join(FIX, file));
    const item = page.locator(`[data-document="${file}"]`);
    await expect(item.getByText("Ke kontrole")).toBeVisible({ timeout: 30_000 });
    await item.getByRole("link", { name: /Zkontrolovat/ }).click();
    await page.waitForURL(/\/dokumenty\/[0-9a-f-]{36}$/);
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("heading", { name: "Zkontrolujte hodnoty" })).toBeVisible();
    await expect(page.locator("span.break-all:visible", { hasText: file })).toBeVisible();
    const sedi = page.locator('button[aria-label^="Sedí:"]:visible');
    for (let n = await sedi.count(); n > 0; n--) {
      await page.locator('button[aria-label^="Sedí:"]:not([disabled]):visible').first().click();
      await expect(sedi).toHaveCount(n - 1, { timeout: 15_000 });
    }
    await page.getByRole("button", { name: "Hotovo, hodnoty sedí" }).click();
    await page.waitForURL(/\/firma\/pruvodce\/dokumenty$/);
  }
  await page.getByRole("link", { name: "Spočítat připravenost" }).click();
  await page.waitForURL(/\/vysledek$/);
  await expect(page.getByRole("img", { name: /Skóre připravenosti/ })).toBeVisible();
  return email;
}

test("balíček: texty → PDF verze → ESG → předání poradci → stav, e-mail a přístup poradce", async ({
  page,
  browser,
}) => {
  const email = await firmWithConfirmedDocs(page);
  await page.getByRole("link", { name: "Připravit balíček pro banku" }).click();
  await expect(page.getByRole("heading", { name: "Připravte balíček pro banku" })).toBeVisible();
  await axe(page);

  // Texty: návrh z dat s místy k doplnění
  await page.getByRole("link", { name: "Zkontrolovat texty a vytvořit balíček" }).click();
  await page.waitForURL(/\/balicek\/texty$/);
  const company = page.getByLabel("Kdo jsme a co děláme");
  await expect(company).toHaveValue(/Pekárna U Mlýna s\.r\.o\./);
  await expect(company).toHaveValue(/\[Doplňte/);
  await expect(page.getByLabel("Na co úvěr použijeme")).toHaveValue(/Etážová pec EP-4/);
  await expect(page.getByRole("button", { name: "Uložit a vytvořit balíček" })).toBeDisabled();
  await axe(page);
  const fill = async (label: string) => {
    const field = page.getByLabel(label);
    await field.fill(
      (await field.inputValue()).replace(/\s*\[Doplňte[^\]]*\]/g, "") +
        " Zaměstnáváme 14 lidí a dodáváme pečivo do 40 obchodů v regionu.",
    );
  };
  await fill("Kdo jsme a co děláme");
  await fill("Na co úvěr použijeme");
  await page.getByRole("button", { name: "Uložit a vytvořit balíček" }).click();
  await page.waitForURL(/\/balicek\?nova=1$/, { timeout: 60_000 });
  await expect(page.getByRole("heading", { name: "Váš balíček je připraven" })).toBeVisible();
  await expect(page.getByText("Vytvořili jsme verzi 1.")).toBeVisible();
  await expect(page.locator('[data-check="texty"]')).toContainText("hotovo");
  await expect(page.locator('[data-check="esg"]')).toContainText("chybí");
  await axe(page);

  const pdf = await page.request.get(
    await page
      .getByRole("link", { name: "Stáhnout PDF" })
      .getAttribute("href")
      .then((h) => h!),
  );
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-disposition"]).toContain("balicek-pro-banku-v1.pdf");
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");

  // ESG: předvyplnění, průvodce, export
  await page.locator('[data-check="esg"]').getByRole("link", { name: "Vyplnit" }).click();
  await page.waitForURL(/\/balicek\/esg$/);
  await expect(page.getByText(/Předvyplněno: Insolvenční rejstřík/)).toHaveCount(0); // otázka je až v sekci G
  await page.getByRole("button", { name: "Uložit a pokračovat" }).click();
  await expect(page.getByText(/Vyberte nebo vyplňte odpověď/).first()).toBeVisible();
  await axe(page);
  const answerSection = async () => {
    for (const fieldset of await page.locator("fieldset[data-question]").all()) {
      if (!(await fieldset.locator("input:checked").count()))
        await fieldset.locator("label").last().click();
    }
    const num = page.locator('[data-question="s_zamestnanci"] input');
    if (await num.count()) await num.fill("14");
    await page.getByRole("button", { name: "Uložit a pokračovat" }).click();
  };
  await answerSection();
  await expect(page.getByRole("heading", { name: "Lidé a společnost" })).toBeVisible();
  await answerSection();
  await expect(page.getByRole("heading", { name: "Řízení firmy" })).toBeVisible();
  await expect(page.getByText(/Předvyplněno: Insolvenční rejstřík/)).toBeVisible();
  await answerSection();
  await expect(page.getByText("Dotazník je vyplněný")).toBeVisible();
  const csv = await page.request.get("/api/esg/export?format=csv");
  expect(await csv.text()).toContain("Kolik máte zaměstnanců");
  const esgPdf = await page.request.get("/api/esg/export?format=pdf");
  expect(esgPdf.headers()["content-type"]).toBe("application/pdf");
  await page.getByRole("link", { name: "Zpět k balíčku" }).click();

  // Nová verze
  await page.getByRole("link", { name: "Upravit a vytvořit novou verzi" }).click();
  await page.getByRole("button", { name: "Uložit a vytvořit balíček" }).click();
  await page.waitForURL(/\/balicek\?nova=1$/, { timeout: 60_000 });
  await expect(page.getByText("Vytvořili jsme verzi 2.")).toBeVisible();
  await expect(page.locator('[data-package-version="1"]')).toBeVisible();
  await expect(page.locator('[data-check="esg"]')).toContainText("hotovo");

  // Předání vyžaduje souhlas
  const handover = page.getByRole("button", { name: "Chci nabídky od bank – předat poradci" });
  await handover.click();
  await expect(page).toHaveURL(/\/balicek/);
  await page.getByRole("checkbox", { name: /Souhlas s předáním údajů poradci/ }).check();
  await handover.click();
  await page.waitForURL(/\/firma\/pripad\?predano=1$/);
  await expect(page.getByRole("heading", { name: "Stav vašeho úvěru" })).toBeVisible();
  await expect(page.locator('[data-step="predano"]')).toHaveAttribute("aria-current", "step");
  await expect(page.getByTestId("poradce")).toContainText("lucie.kralova@demo.cz");
  await expect(page.getByText(/Váš případ jsme předali poradci/).first()).toBeVisible();
  await axe(page);

  // Přihlášení vede rovnou na stav; e-mail v demo poště
  await page.goto("/firma");
  await page.waitForURL(/\/firma\/pripad$/);
  const mail = page
    .locator("li", { hasText: `Pro ${email}` })
    .filter({ hasText: "Stav vašeho úvěru: Předáno poradci" });
  await expect(async () => {
    await page.goto("/demo/posta");
    await expect(mail.first()).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });

  // Poradkyně (přiřazená) balíček stáhne
  const href = await (async () => {
    await page.goto("/firma/pripad");
    return page.getByRole("link", { name: /Verze 2 z/ }).getAttribute("href");
  })();
  const advisor = await (await browser.newContext()).newPage();
  await advisor.goto("/prihlaseni");
  await advisor.waitForLoadState("networkidle");
  await advisor.getByRole("button", { name: "Přihlásit se heslem" }).click();
  await advisor.getByLabel("E-mail").fill("lucie.kralova@demo.cz");
  await advisor.getByLabel("Heslo").fill("Demo1234!");
  await advisor.getByRole("button", { name: "Přihlásit se", exact: true }).click();
  await advisor.waitForURL(/overeni/);
  await advisor.getByLabel("Kód z ověřovací aplikace").fill(totp("JBSWY3DPEHPK3PXPLUCIEDEMO2FA"));
  await advisor.getByRole("button", { name: "Ověřit" }).click();
  await expect(advisor).not.toHaveURL(/\/prihlaseni\//);
  const advisorPdf = await advisor.request.get(href!);
  expect(advisorPdf.status()).toBe(200);
  expect((await advisorPdf.body()).subarray(0, 5).toString()).toBe("%PDF-");

  // Jiný poradce (nepřiřazený) ne
  const other = await (await browser.newContext()).newPage();
  await other.goto("/prihlaseni");
  await other.waitForLoadState("networkidle");
  await other.getByRole("button", { name: "Přihlásit se heslem" }).click();
  await other.getByLabel("E-mail").fill("jan.horak@demo.cz");
  await other.getByLabel("Heslo").fill("Demo1234!");
  await other.getByRole("button", { name: "Přihlásit se", exact: true }).click();
  await other.waitForURL(/overeni/);
  await other.getByLabel("Kód z ověřovací aplikace").fill(totp("KRSXG5DFON2GKZLUJANDEMO2FAXY"));
  await other.getByRole("button", { name: "Ověřit" }).click();
  await expect(other).not.toHaveURL(/\/prihlaseni\//);
  expect((await other.request.get(href!, { maxRedirects: 0 })).status()).toBe(404);
});
