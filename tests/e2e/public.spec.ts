import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const summary = results.violations.map((v) => ({
    id: v.id,
    targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")),
  }));
  expect(summary, JSON.stringify(summary, null, 2)).toEqual([]);
}

const publicPages = [
  "/",
  "/kalkulacka-uveru",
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
];

test.describe("veřejné stránky – přístupnost a SEO", () => {
  for (const path of publicPages) {
    test(`${path}: axe, lang, title, description, canonical, jedno H1`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("lang", "cs");
      await expect(page).toHaveTitle(/.{10,}/);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /.{50,}/);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        new RegExp(`${path === "/" ? "/?$" : path}$`),
      );
      await expect(page.locator('meta[property="og:image"]').first()).toHaveAttribute(
        "content",
        /opengraph-image/,
      );
      await expect(page.locator("h1")).toHaveCount(1);
      await expectNoAxeViolations(page);
    });
  }

  test("JSON-LD na úvodu: Organization, WebSite, HowTo, FAQPage", async ({ page }) => {
    await page.goto("/");
    const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
    const types = blocks.flatMap((b) => {
      const parsed = JSON.parse(b);
      return (Array.isArray(parsed) ? parsed : [parsed]).map((item) => item["@type"]);
    });
    expect(types).toEqual(expect.arrayContaining(["Organization", "WebSite", "HowTo", "FAQPage"]));
  });

  test("JSON-LD na článku: Article a BreadcrumbList", async ({ page }) => {
    await page.goto("/uver-pro-osvc");
    const text = (await page.locator('script[type="application/ld+json"]').allTextContents()).join(
      " ",
    );
    expect(text).toContain('"Article"');
    expect(text).toContain('"BreadcrumbList"');
  });

  test("právní šablony jsou zatím noindex", async ({ page }) => {
    await page.goto("/ochrana-osobnich-udaju");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });

  test("sitemap.xml a robots.txt", async ({ request }) => {
    const sitemap = await (await request.get("/sitemap.xml")).text();
    for (const path of ["/kalkulacka-uveru", "/uver-pro-osvc", "/zaruka-nrb-jak-na-to"])
      expect(sitemap).toContain(path);
    expect(sitemap).not.toContain("/design");
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Disallow: /firma");
    expect(robots).toContain("Sitemap:");
  });

  test("OG obrázek se vygeneruje", async ({ request }) => {
    const response = await request.get("/opengraph-image");
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("image/png");
  });
});

test.describe("kalkulačka", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/kalkulacka-uveru");
    await page.waitForLoadState("networkidle");
  });

  async function fill(page: Page) {
    await page.getByLabel("Roční obrat").fill("12000000");
    await page.getByLabel("Zisk nebo základ daně", { exact: true }).fill("1500000");
    await page.getByLabel("Současné měsíční splátky").fill("20000");
    await page.getByRole("radio", { name: "Stroje a technologie" }).check({ force: true });
  }

  test("výsledek hned, bez registrace, s upozorněním a CTA; měří události", async ({ page }) => {
    await fill(page);
    await page.getByRole("button", { name: "Zobrazit výsledek" }).click();

    const result = page.getByRole("region", { name: "Váš orientační výsledek" });
    await expect(result).toBeVisible();
    await expect(
      result.getByRole("img", { name: /Skóre připravenosti: \d+ ze 100/ }),
    ).toBeVisible();
    await expect(result.getByText(/\d[\d\s]* – [\d\s]+Kč/)).toBeVisible();
    await expect(
      result.getByRole("listitem").filter({ has: page.locator("p.font-semibold") }),
    ).toHaveCount(3);
    await expect(result.getByText("Orientační odhad, ne nabídka úvěru")).toBeVisible();
    await expectNoAxeViolations(page);

    const cta = result.getByRole("link", { name: "Připravit podklady zdarma" });
    await cta.click();
    await expect(page).toHaveURL(/\/registrace$/);

    const events = await page.evaluate(() =>
      ((window as unknown as { plausible?: { q?: unknown[][] } }).plausible?.q ?? []).map(
        (args) => args[0],
      ),
    );
    // Po přechodu na novou stránku (client navigace) fronta přetrvá.
    expect(events).toEqual(["calculator_started", "calculator_completed", "signup_started"]);
  });

  test("chyby u povinných polí a neplatného IČO", async ({ page }) => {
    await page.getByLabel(/^IČO/).fill("12345678");
    await page.getByLabel(/^IČO/).blur();
    await page.getByRole("button", { name: "Zobrazit výsledek" }).click();
    await expect(page.getByText("Zadejte roční obrat.")).toBeVisible();
    await expect(page.getByText(/Tohle IČO neexistuje/)).toBeVisible();
    await expect(page.getByLabel("Roční obrat")).toHaveAttribute("aria-invalid", "true");
  });

  test("zpřesnění: odpisy a vlastní zdroje změní výsledek a vysvětlí proč", async ({ page }) => {
    await page.getByLabel("Roční obrat").fill("12000000");
    await page.getByLabel("Zisk nebo základ daně", { exact: true }).fill("600000");
    await page.getByLabel("Současné měsíční splátky").fill("20000");
    await page.getByRole("radio", { name: "Stroje a technologie" }).check({ force: true });
    await page.getByText("Zpřesnit výpočet").click();
    await page.getByLabel(/^Odpisy za stejný rok/).fill("400000");
    await page.getByLabel(/^Rok, kdy jste začali podnikat/).fill("2015");
    await page.getByRole("button", { name: "Zobrazit výsledek" }).click();

    const result = page.getByRole("region", { name: "Váš orientační výsledek" });
    const summary = result.getByRole("region", { name: "Co zpřesnění změnilo" });
    await expect(summary).toBeVisible();
    await expect(summary.getByText(/Odpisy nejsou skutečný výdaj/)).toBeVisible();
    await expect(summary.getByText(/^\+[\d\s]+Kč$/)).toBeVisible();
    await expectNoAxeViolations(page);

    // Vlastní zdroje se ptáme jen u investice; malá částka výši omezí.
    await page.getByLabel(/^Kolik do investice dáte z vlastního/).fill("150000");
    await expect(
      result.getByText("Výši teď omezují hlavně vlastní zdroje na investici."),
    ).toBeVisible();
    await expect(result.getByTestId("rozpeti-kalkulacka")).toContainText("850 000 Kč");
  });

  test("osobní účel → mimo službu", async ({ page }) => {
    await page.getByLabel("Roční obrat").fill("1000000");
    await page.getByLabel("Zisk nebo základ daně", { exact: true }).fill("300000");
    await page.getByLabel("Současné měsíční splátky").fill("0");
    await page.getByRole("radio", { name: /Osobní potřeba/ }).check({ force: true });
    await page.getByRole("button", { name: "Zobrazit výsledek" }).click();
    await expect(page.getByText("Pomáháme jen s podnikatelskými úvěry")).toBeVisible();
    await expect(page.getByRole("link", { name: "Připravit podklady zdarma" })).toHaveCount(0);
  });
});
