import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { unzipSync, strFromU8 } from "fflate";
import { totp } from "./helpers/totp";

/**
 * Účty, role, souhlasy a Moje data – v demo režimu se smyšlenými daty.
 * Testy na úrovni databáze (RLS) jsou v supabase/tests/rls.test.ts.
 */

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
async function axe(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  const summary = results.violations.map((v) => ({
    id: v.id,
    targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")),
  }));
  expect(summary, JSON.stringify(summary, null, 2)).toEqual([]);
}

const unique = () => `test-${Date.now()}-${Math.floor(Math.random() * 1e6)}@demo.cz`;
const LUCIE_SECRET = "JBSWY3DPEHPK3PXPLUCIEDEMO2FA";
const JAN_SECRET = "KRSXG5DFON2GKZLUJANDEMO2FAXY";
const ADMIN_SECRET = "MFRGGZDFMZTWQ2LKADMINDEMO2FA";

async function openMagicLinkFor(page: Page, email: string) {
  await page.goto("/demo/posta");
  const mail = page.locator("li", { hasText: `Pro ${email}` }).first();
  await mail.getByRole("link", { name: "Otevřít odkaz z e-mailu" }).click();
}

async function loginWithPassword(page: Page, email: string) {
  await page.goto("/prihlaseni");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Přihlásit se heslem" }).click();
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Heslo").fill("Demo1234!");
  await page.getByRole("button", { name: "Přihlásit se", exact: true }).click();
  // Počkat, až server nastaví session (jinak další navigace odpověď přeruší).
  await page.waitForURL(/\/(firma|poradce|admin)|\/prihlaseni\/(overeni|nastaveni-overeni)/);
}

async function passTotp(page: Page, secret: string) {
  await expect(page).toHaveURL(/\/prihlaseni\/overeni/);
  await page.getByLabel("Kód z ověřovací aplikace").fill(totp(secret));
  await page.getByRole("button", { name: "Ověřit" }).click();
  await expect(page).not.toHaveURL(/\/prihlaseni\//);
}

test.describe("registrace firmy", () => {
  test("magic link → rovnou krok IČO → Moje data (souhlasy, export)", async ({ page }) => {
    const email = unique();
    await page.goto("/registrace");
    await page.waitForLoadState("networkidle");
    await axe(page);
    await expect(page.getByLabel(/Chci dostávat tipy/)).not.toBeChecked();
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Jméno a příjmení").fill("Eva Testová");
    await page.getByLabel(/Souhlasím se zpracováním/).check();
    await page.getByRole("button", { name: "Pokračovat" }).click();

    await expect(page.getByRole("heading", { name: "Zkontrolujte e-mail" })).toBeVisible();
    await openMagicLinkFor(page, email);

    // Žádný prázdný dashboard – rovnou krok 1
    await expect(page).toHaveURL(/\/firma\/pruvodce\/ico$/);
    await expect(page.getByText("Krok 1 z 5")).toBeVisible();
    await axe(page);
    await page.getByLabel("IČO vaší firmy").fill("25596641");
    await page.getByRole("button", { name: "Načíst údaje" }).click();
    await expect(page.getByRole("heading", { name: "Pekárna U Mlýna s.r.o." })).toBeVisible();
    await page.getByLabel(/smím jednat/).check();
    await page.getByRole("button", { name: "Údaje sedí, pokračovat" }).click();
    await expect(page).toHaveURL(/\/firma\/pruvodce\/ucel$/);
    await expect(page.getByText("Pekárna U Mlýna s.r.o.").first()).toBeVisible();

    // Moje data
    await page.goto("/firma/nastaveni/moje-data");
    await axe(page);
    const processing = page.locator("li", { hasText: "Zpracování osobních údajů" });
    const marketing = page.locator("li", { hasText: "Tipy a novinky e-mailem" });
    await expect(processing.getByText("Uděleno", { exact: true })).toBeVisible();
    await expect(marketing.getByText("Neuděleno")).toBeVisible();
    await marketing.getByRole("button", { name: "Udělit souhlas" }).click();
    await expect(marketing.getByText("Uděleno", { exact: true })).toBeVisible();
    await marketing.getByRole("button", { name: "Odvolat souhlas" }).click();
    await expect(marketing.getByText("Neuděleno")).toBeVisible();

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("link", { name: "Stáhnout ZIP" }).click(),
    ]);
    const buffer = Buffer.concat(
      await (async () => {
        const chunks: Buffer[] = [];
        for await (const c of await download.createReadStream()) chunks.push(c as Buffer);
        return chunks;
      })(),
    );
    const files = unzipSync(new Uint8Array(buffer));
    expect(Object.keys(files)).toEqual(expect.arrayContaining(["data.json", "soubory/README.txt"]));
    const data = JSON.parse(strFromU8(files["data.json"]));
    expect(data.profile.email).toBe(email);
    expect(data.companies[0].name).toBe("Pekárna U Mlýna s.r.o.");
    // registrace + udělení + odvolání marketingu, každý záznam s verzí textu
    expect(
      data.consents.map(
        (c: { consent_type: string; granted: boolean }) => `${c.consent_type}:${c.granted}`,
      ),
    ).toEqual(["zpracovani_udaju:true", "marketing:true", "marketing:false"]);
    expect(data.consents[0].version).toBe(1);
  });

  test("s heslem → hned krok IČO; bez souhlasu to nejde", async ({ page }) => {
    await page.goto("/registrace");
    await page.waitForLoadState("networkidle");
    await page.getByLabel("E-mail").fill(unique());
    await page.getByLabel("Jméno a příjmení").fill("Ota Heslový");
    await page.getByLabel("Chci se přihlašovat heslem").check();
    await page.getByLabel("Heslo").fill("dlouhe-heslo-123");
    await page.getByRole("button", { name: "Vytvořit účet" }).click();
    await expect(page.getByText(/Bez tohoto souhlasu/)).toBeVisible();
    await page.getByLabel(/Souhlasím se zpracováním/).check();
    await page.getByLabel("Heslo").fill("dlouhe-heslo-123");
    await page.getByRole("button", { name: "Vytvořit účet" }).click();
    await expect(page).toHaveURL(/\/firma\/pruvodce\/ico$/);
  });

  test("výmaz: žádost přes dialog", async ({ page }) => {
    await page.goto("/registrace");
    await page.waitForLoadState("networkidle");
    await page.getByLabel("E-mail").fill(unique());
    await page.getByLabel("Jméno a příjmení").fill("Iva Mazací");
    await page.getByLabel("Chci se přihlašovat heslem").check();
    await page.getByLabel("Heslo").fill("dlouhe-heslo-123");
    await page.getByLabel(/Souhlasím se zpracováním/).check();
    await page.getByRole("button", { name: "Vytvořit účet" }).click();
    await page.waitForURL(/\/firma\/pruvodce\/ico$/);
    await page.goto("/firma/nastaveni/moje-data");
    await page.getByRole("button", { name: "Požádat o výmaz údajů" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Odeslat žádost o výmaz" }).click();
    await expect(page.getByRole("dialog").getByText(/Potvrďte prosím/)).toBeVisible();
    await page.getByRole("dialog").getByLabel("Rozumím, že výmaz nejde vrátit.").check();
    await page.getByRole("button", { name: "Odeslat žádost o výmaz" }).click();
    await expect(page.getByText("Žádost o výmaz jsme přijali")).toBeVisible();
  });
});

test.describe("ochrana tras a role", () => {
  test("bez přihlášení → přihlášení; export API → 401", async ({ page, request }) => {
    await page.goto("/firma/nastaveni/moje-data");
    await expect(page).toHaveURL(/\/prihlaseni\?next=%2Ffirma%2Fnastaveni%2Fmoje-data/);
    expect((await request.get("/api/moje-data/export")).status()).toBe(401);
  });

  test("firma se nedostane do administrace ani k poradcům", async ({ page }) => {
    await loginWithPassword(page, "petr.novak@demo.cz");
    await expect(page).toHaveURL(/\/firma\//);
    // Přesměrování dokončí až klient (firma → další krok), proto goto může skončit „přerušeně“.
    await page.goto("/admin").catch(() => undefined);
    await expect(page).toHaveURL(/\/firma/);
    await page.goto("/poradce").catch(() => undefined);
    await expect(page).toHaveURL(/\/firma/);
  });

  test("poradkyně musí zadat 2FA a vidí jen přiřazený případ", async ({ page }) => {
    await loginWithPassword(page, "lucie.kralova@demo.cz");
    await expect(page).toHaveURL(/\/prihlaseni\/overeni/);
    await page.goto("/poradce");
    await expect(page).toHaveURL(/\/prihlaseni\/overeni/);
    await page.getByLabel("Kód z ověřovací aplikace").fill("000000");
    await page.getByRole("button", { name: "Ověřit" }).click();
    await expect(page.getByText("Kód nesedí")).toBeVisible();
    await passTotp(page, LUCIE_SECRET);
    await expect(page).toHaveURL(/\/poradce$/);
    await expect(page.getByText("Strojírna Novák s.r.o.")).toBeVisible();
    await expect(page.getByText("Tomáš Dvořák")).toHaveCount(0);
    await axe(page);
  });

  test("nepřiřazený poradce nevidí nic", async ({ page }) => {
    await loginWithPassword(page, "jan.horak@demo.cz");
    await passTotp(page, JAN_SECRET);
    await expect(page.getByText("Zatím vám administrátor nepřiřadil žádný případ")).toBeVisible();
  });
});

test.describe("pozvánky", () => {
  test("admin pozve poradce → aktivace → povinné nastavení 2FA", async ({ page, browser }) => {
    const email = unique().replace("@demo.cz", "@poradci.cz");
    await loginWithPassword(page, "admin@demo.cz");
    await passTotp(page, ADMIN_SECRET);
    await page.goto("/admin/pozvanky");
    await axe(page);
    await page.getByLabel("E-mail").fill(email);
    await page.getByRole("button", { name: "Poslat pozvánku" }).click();
    const link = await page.locator("code", { hasText: "/pozvanka/" }).textContent();
    expect(link).toBeTruthy();

    const invited = await (await browser.newContext()).newPage();
    await invited.goto(new URL(link!).pathname);
    await invited.waitForLoadState("networkidle");
    await invited.getByLabel("Jméno a příjmení").fill("Nový Poradce");
    await invited.getByLabel("Heslo", { exact: true }).fill("bezpecne-heslo-1");
    await invited.getByLabel("Heslo znovu").fill("bezpecne-heslo-1");
    await invited.getByRole("button", { name: "Aktivovat účet" }).click();
    await expect(invited).toHaveURL(/\/prihlaseni\/nastaveni-overeni/);
    await invited.goto("/poradce").catch(() => undefined);
    // Bez nastaveného 2FA ho aplikace vrátí na nastavení – do /poradce se nedostane.
    await expect(invited).toHaveURL(/\/prihlaseni\/nastaveni-overeni/);
    await invited.waitForLoadState("networkidle");
    await invited.getByRole("button", { name: "Začít nastavení" }).click();
    await invited.getByText("Nejde naskenovat? Zadejte klíč ručně").click();
    const secret = (await invited.locator("details code").textContent())!.trim();
    await invited.getByLabel("Kód z ověřovací aplikace").fill(totp(secret));
    await invited.getByRole("button", { name: "Dokončit nastavení" }).click();
    await expect(invited).toHaveURL(/\/poradce$/);
    await expect(invited.getByRole("heading", { name: "Moje případy" })).toBeVisible();

    // Pozvánku nejde použít podruhé
    await invited.goto(new URL(link!).pathname);
    await expect(invited.getByText("Pozvánka neplatí")).toBeVisible();
  });
});
