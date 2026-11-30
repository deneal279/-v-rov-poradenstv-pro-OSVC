import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function axe(page: Page, include?: string) {
  let builder = new AxeBuilder({ page }).withTags(WCAG_TAGS);
  if (include) builder = builder.include(include);
  const results = await builder.analyze();
  const summary = results.violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    help: v.help,
    targets: v.nodes.slice(0, 5).map((n) => n.target.join(" ")),
  }));
  expect(summary, JSON.stringify(summary, null, 2)).toEqual([]);
}

test.describe("/design – přístupnost (axe)", () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/design");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("celá stránka bez porušení WCAG 2.2 AA", async ({ page }) => {
    await axe(page);
  });

  test("otevřený select", async ({ page }) => {
    await page.getByRole("combobox").first().click();
    await expect(page.getByRole("listbox")).toBeVisible();
    await axe(page, "[role=listbox]");
  });

  test("otevřený popover „Co to znamená?“", async ({ page }) => {
    await page.getByRole("button", { name: "Co to znamená: Zajištění úvěru?" }).click();
    await expect(page.getByText("Majetek nebo záruka")).toBeVisible();
    await axe(page, "[data-radix-popper-content-wrapper]");
  });

  test("otevřený dialog", async ({ page }) => {
    await page.getByRole("button", { name: "Předat poradci" }).first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await axe(page, "[role=dialog]");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("otevřený sheet zespodu", async ({ page }) => {
    await page.getByRole("button", { name: "Sheet zespodu (mobil)" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await axe(page, "[role=dialog]");
  });

  test("toast", async ({ page }) => {
    await page.getByRole("button", { name: "Chyba s akcí" }).click();
    await expect(page.getByText("Nepodařilo se uložit")).toBeVisible();
    await axe(page, "[data-sonner-toaster]");
  });

  test("tabulka ve stavu načítání a prázdná", async ({ page }) => {
    await page.getByRole("button", { name: "Načítání" }).click();
    await axe(page, "#tabulka");
    await page.getByRole("button", { name: "Prázdná" }).click();
    await expect(page.getByText("Zatím tu nejsou žádné případy")).toBeVisible();
    await axe(page, "#tabulka");
  });
});

test.describe("/design – chování komponent", () => {
  test("IČO: vložení s mezerami a CZ, kontrola součtu", async ({ page }) => {
    await page.goto("/design");
    const ico = page.getByLabel("IČO").first();
    await ico.fill("CZ 270 82 441");
    await expect(ico).toHaveValue("27082441");
    await ico.blur();
    await expect(page.getByText("Tohle IČO neexistuje").first()).toBeVisible();
    await ico.fill("27082440");
    await expect(page.getByText("IČO je platné").first()).toBeAttached();
  });

  test("částka: formát s mezerami během psaní", async ({ page }) => {
    await page.goto("/design");
    const amount = page.getByLabel("Roční obrat");
    await amount.pressSequentially("1250000");
    await expect(amount).toHaveValue("1 250 000");
  });

  test("dialog jde ovládat z klávesnice a vrací focus", async ({ page }) => {
    await page.goto("/design");
    const trigger = page.getByRole("button", { name: "Smazat dokument" });
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
  });

  test("řazení tabulky ohlašuje aria-sort", async ({ page, isMobile }) => {
    test.skip(isMobile, "Na mobilu se zobrazují karty místo tabulky.");
    await page.goto("/design");
    const header = page.getByRole("columnheader", { name: /Skóre/ });
    await expect(header).toHaveAttribute("aria-sort", "descending");
    await header.getByRole("button").click();
    await expect(header).toHaveAttribute("aria-sort", "ascending");
  });
});
