import { expect, test } from "@playwright/test";
import { axe, login, SECRETS, uploadAndConfirm } from "./helpers/flows";

/**
 * Hlavní cesta od začátku do konce (mobil i desktop):
 * kalkulačka → registrace → IČO → nahrání → potvrzení hodnot → výsledek → balíček → předání poradci
 * → poradce změní stav → firma vidí změnu (stránka stavu, upozornění, e-mail).
 */
test.describe.configure({ timeout: 300_000 });

test("celá cesta firmy a poradce", async ({ page, browser }) => {
  const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const firmName = `Cesta E2E ${stamp} s.r.o.`;
  const email = `cesta-${stamp}@demo.cz`;

  await test.step("kalkulačka → registrace", async () => {
    await page.goto("/kalkulacka-uveru");
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Roční obrat").fill("9600000");
    await page.getByLabel("Zisk nebo základ daně", { exact: true }).fill("1200000");
    await page.getByLabel("Současné měsíční splátky").fill("38400");
    await page.getByRole("combobox", { name: "Na co peníze potřebujete?" }).click();
    await page.getByRole("option", { name: "Stroje a technologie" }).click();
    await page.getByRole("button", { name: "Zobrazit výsledek" }).click();
    await page
      .getByRole("region", { name: "Váš orientační výsledek" })
      .getByRole("link", { name: "Připravit podklady zdarma" })
      .click();
    await expect(page).toHaveURL(/\/registrace$/);
    await page.waitForLoadState("networkidle");
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Jméno a příjmení").fill("Eva Cestová");
    await page.getByLabel("Chci se přihlašovat heslem").check();
    await page.getByLabel("Heslo").fill("dlouhe-heslo-123");
    await page.getByLabel(/Souhlasím se zpracováním/).check();
    await page.getByRole("button", { name: "Vytvořit účet" }).click();
    await page.waitForURL(/\/firma\/pruvodce\/ico$/);
  });

  await test.step("IČO a účel", async () => {
    await page.waitForLoadState("networkidle");
    await page.getByLabel("IČO vaší firmy").fill("25596641");
    await page.getByRole("button", { name: "Načíst údaje" }).click();
    await expect(page.getByRole("heading", { name: "Kontroly v registrech" })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole("button", { name: "Opravit: Obchodní jméno" }).click();
    await page.getByLabel("Obchodní jméno").fill(firmName);
    await page.getByRole("button", { name: "Uložit opravu" }).click();
    await page.getByLabel(/smím jednat/).check();
    await page.getByRole("button", { name: "Údaje sedí, pokračovat" }).click();
    await page.waitForURL(/\/firma\/pruvodce\/ucel$/);
    await page.waitForLoadState("networkidle");
    await page
      .getByLabel("Na co peníze potřebujete?")
      .filter({ visible: true })
      .selectOption("stroje");
    await page
      .getByLabel("Popište to jednou dvěma větami")
      .fill("Nová etážová pec, zvýší kapacitu o třetinu.");
    await page.getByLabel("Kolik potřebujete?").fill("1500000");
    await page.getByRole("button", { name: "Pokračovat k podkladům" }).click();
    await page.waitForURL(/\/firma\/pruvodce\/dokumenty$/);
    await page.waitForLoadState("networkidle");
  });

  await test.step("nahrání a potvrzení hodnot", async () => {
    for (const file of [
      "vysledovka-2025.pdf",
      "vysledovka-2024.pdf",
      "rozvaha-2025.pdf",
      "vypis-z-uctu-10-2026.csv",
      "nabidka-pec.pdf",
    ])
      await uploadAndConfirm(page, file);
  });

  await test.step("výsledek", async () => {
    await page.getByRole("link", { name: "Spočítat připravenost" }).click();
    await page.waitForURL(/\/vysledek$/);
    await expect(page.getByRole("img", { name: /Skóre připravenosti: \d+ ze 100/ })).toBeVisible();
    await expect(page.getByText("Je to odhad, ne nabídka úvěru")).toBeVisible();
  });

  await test.step("balíček a předání poradci", async () => {
    await page.getByRole("link", { name: "Připravit balíček pro banku" }).click();
    await page.getByRole("link", { name: "Zkontrolovat texty a vytvořit balíček" }).click();
    await page.waitForURL(/\/balicek\/texty$/);
    for (const label of ["Kdo jsme a co děláme", "Na co úvěr použijeme"]) {
      const field = page.getByLabel(label);
      await field.fill(
        (await field.inputValue()).replace(/\s*\[Doplňte[^\]]*\]/g, "") + " Zaměstnáváme 14 lidí.",
      );
    }
    await page.getByRole("button", { name: "Uložit a vytvořit balíček" }).click();
    await page.waitForURL(/\/balicek\?nova=1$/, { timeout: 90_000 });
    await expect(page.getByRole("heading", { name: "Váš balíček je připraven" })).toBeVisible();
    await page.getByRole("checkbox", { name: /Souhlas s předáním údajů poradci/ }).check();
    await page.getByRole("button", { name: "Chci nabídky od bank – předat poradci" }).click();
    await page.waitForURL(/\/firma\/pripad\?predano=1$/);
    await expect(page.locator('[data-step="predano"]')).toHaveAttribute("aria-current", "step");
  });

  await test.step("poradce převezme a podá v bance", async () => {
    const advisor = await (await browser.newContext({ ...test.info().project.use })).newPage();
    await login(advisor, "lucie.kralova@demo.cz", SECRETS.lucie);
    await advisor.goto("/poradce");
    await advisor.getByLabel("Hledat firmu nebo IČO").fill(`Cesta E2E ${stamp}`);
    const card = advisor.locator(`[data-case="${firmName}"]:visible`);
    await expect(card).toBeVisible();
    await advisor.goto((await card.getAttribute("href"))!);
    await advisor.getByRole("button", { name: "Začít kontrolu" }).click();
    await expect(advisor.getByText("Stav změněn. Klient dostane e-mail.").first()).toBeVisible();
    await advisor.getByRole("button", { name: "Podáno v bance" }).click();
    await expect(advisor.getByRole("heading", { name: "Historie stavů a přístupů" })).toBeVisible();
    await expect(advisor.locator("ol").getByText("Podáno v bance").first()).toBeVisible();
    await advisor.context().close();
  });

  await test.step("firma vidí změnu", async () => {
    await page.goto("/firma");
    await page.waitForURL(/\/firma\/pripad$/);
    await expect(page.locator('[data-step="podano"]')).toHaveAttribute("aria-current", "step");
    await expect(
      page.getByText("Poradce podal žádost v bance. Teď čekáme na její posouzení.").first(),
    ).toBeVisible();
    await axe(page);
    const mail = page
      .locator("li", { hasText: `Pro ${email}` })
      .filter({ hasText: "Stav vašeho úvěru: Podáno v bance" });
    await expect(async () => {
      await page.goto("/demo/posta");
      await expect(mail.first()).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 30_000 });
  });
});
