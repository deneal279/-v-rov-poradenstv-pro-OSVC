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

  test("ARES: načte firmu, doplní rok založení, u OSVČ otevře zpřesnění", async ({ page }) => {
    const load = page.getByRole("button", { name: "Načíst údaje z ARES" });
    await expect(load).toBeDisabled();
    await page.getByLabel(/^IČO/).fill("25596641");
    await load.click();
    const card = page.getByTestId("ares-firma");
    await expect(card).toContainText("Pekárna U Mlýna s.r.o.");
    await expect(card).toContainText("Z registru: ARES");
    await expect(page.getByLabel(/^Rok, kdy jste začali podnikat/)).toHaveValue("2011");

    // Jiné IČO = starý výsledek zmizí; OSVČ otevře zpřesnění a nenabízí „Nejsem OSVČ“.
    await page.getByLabel(/^IČO/).fill("11111127");
    await expect(card).toHaveCount(0);
    await page.getByRole("button", { name: "Načíst údaje z ARES" }).click();
    await expect(page.getByTestId("ares-firma")).toContainText("Petr Svoboda");
    await expect(page.getByRole("radio", { name: "Zatím nevybráno" })).toBeVisible();
    await expect(page.getByLabel(/^Rok, kdy jste začali podnikat/)).toHaveValue("2011");
    await expectNoAxeViolations(page);
  });

  test("ARES: výpadek registru kalkulačku nezastaví", async ({ page }) => {
    await page.getByLabel(/^IČO/).fill("00000019");
    await page.getByRole("button", { name: "Načíst údaje z ARES" }).click();
    await expect(page.getByText("ARES teď neodpovídá")).toBeVisible();
    await fill(page);
    await page.getByRole("button", { name: "Zobrazit výsledek" }).click();
    await expect(page.getByRole("region", { name: "Váš orientační výsledek" })).toBeVisible();
  });

  test("simulátor Co kdyby přepočítá splátku a nabídne poskytovatele", async ({ page }) => {
    await fill(page);
    await page.getByRole("button", { name: "Zobrazit výsledek" }).click();
    const sim = page.getByRole("region", { name: /Co kdyby/ });
    await expect(sim).toBeVisible();
    const payment = sim.getByTestId("simulator-splatka");
    const before = await payment.innerText();
    await sim.getByRole("slider", { name: "Výše úvěru" }).fill("3000000");
    await expect(payment).not.toHaveText(before);
    await expect(sim.getByRole("slider", { name: "Výše úvěru" })).toHaveAttribute(
      "aria-valuetext",
      /3\s000\s000\sKč/,
    );
    // Delší splatnost = nižší splátka.
    const atFive = await payment.innerText();
    await sim.getByRole("slider", { name: "Doba splácení" }).fill("120");
    const toNumber = (t: string) => Number(t.replace(/\D/g, ""));
    await expect
      .poll(async () => toNumber(await payment.innerText()))
      .toBeLessThan(toNumber(atFive));
    await expect(sim.getByTestId("simulator-verdikt")).toBeVisible();

    const who = page.getByRole("region", { name: "Kdo by vás mohl financovat" });
    await expect(
      who.getByTestId("kdo-financuje-seznam").getByRole("listitem").first(),
    ).toBeVisible();
    await expect(who.getByRole("link", { name: /Celý přehled bank/ })).toHaveAttribute(
      "href",
      "/banky",
    );
    await expectNoAxeViolations(page);
  });
});

test.describe("přehled bank", () => {
  test("filtruje podle účelu a formy podnikání, ukazuje sazby a zkušenosti", async ({ page }) => {
    await page.goto("/banky");
    await expect(
      page.getByRole("heading", { level: 1, name: "Banky a financování pro firmy" }),
    ).toBeVisible();
    const list = page.getByRole("list", { name: "Poskytovatelé" });
    await expect(list.getByRole("article").first()).toBeVisible();
    const total = await list.getByRole("article").count();
    expect(total).toBeGreaterThan(1);
    await expect(page.getByText(/\d+,\d–\d+,\d % p\. a\./).first()).toBeVisible();
    await expect(page.getByText("Zkušenosti našich poradců").first()).toBeVisible();
    // Interní poznámky a kritéria se nesmí dostat na veřejnou stránku.
    await expect(page.getByText(/min_score|internal/i)).toHaveCount(0);

    await page.getByRole("radio", { name: "Firemní vozidla" }).check({ force: true });
    await page.getByRole("radio", { name: "OSVČ" }).check({ force: true });
    await page.getByRole("radio", { name: "Déle než 3 roky" }).check({ force: true });
    await expect(page.getByRole("status")).toContainText(/z \d+ poskytovatelů může odpovídat/);
    await expect(page.getByText("Sedí na vaše zadání").first()).toBeVisible();
    await page.getByRole("combobox", { name: "Seřadit" }).selectOption("sazba");
    await page.getByRole("button", { name: "Zrušit filtr" }).click();
    await expect(page.getByRole("status")).toContainText("poskytovatelů v přehledu");
    await expectNoAxeViolations(page);
  });

  test("na mobilu se k přehledu dostanu přes menu v hlavičce", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto("/");
    await page.locator('header summary[aria-label="Menu"]').click();
    await page
      .getByRole("navigation", { name: "Menu" })
      .getByRole("link", { name: "Banky" })
      .click();
    await expect(page).toHaveURL(/\/banky$/);
    await expect(page.locator("header details")).not.toHaveAttribute("open", "");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );
  });

  test("API vrací jen veřejné sloupce", async ({ request }) => {
    const res = await request.get("/api/banky");
    expect(res.ok()).toBe(true);
    const { providers } = (await res.json()) as { providers: Record<string, unknown>[] };
    expect(providers.length).toBeGreaterThan(0);
    for (const p of providers) {
      expect(Object.keys(p)).not.toEqual(expect.arrayContaining(["notes"]));
      expect(p).not.toHaveProperty("minScore");
      expect(p).not.toHaveProperty("notes");
    }
  });
});
