# Balíček pro banku, ESG a předání poradci (fáze 9)

## Tok pro firmu

1. **Výsledek** → „Připravit balíček pro banku“ (`/firma/pruvodce/balicek`): co balíček potřebuje (výsledek, povinné dokumenty, texty, ESG).
2. **Texty** (`/balicek/texty`): návrh „Kdo jsme a co děláme“ a „Na co úvěr použijeme“. Co v datech není, zůstane jako výzva „[Doplňte: …]“; balíček nejde vytvořit, dokud tam výzvy zůstávají. Jde vrátit původní návrh.
3. **Vytvoření balíčku** = nová verze (nic se nepřepisuje). Obrazovka „Váš balíček je připraven“: náhled (desktop v rámu, mobil odkaz), stažení, co je hotovo / co chybí, předchozí verze.
4. **ESG dotazník** (`/balicek/esg`): průvodce po třech částech (životní prostředí, lidé, řízení firmy), otázky lidskou řečí, „Nevím“ je platná odpověď, předvyplnění se zdrojem, souhrn a export do PDF a CSV (Excel). Odpovědi se dostanou do balíčku.
5. **Předání**: „Chci nabídky od bank – předat poradci“ jen se zaškrtnutým souhlasem (verzovaný text, záznam: kdo, kdy, verze, IP). Pak přechod stavu `vysledek → predano` přes databázovou funkci.
6. **Stav případu** (`/firma/pripad`): časová osa (hlavní cesta + odbočky doplnění/zamítnutí), „Co bude dál“, kontakt na poradce, poslední balíček, upozornění. Po přihlášení vede firma rovnou sem.

## PDF (`src/server/package`)

- `@react-pdf/renderer`, písmo Manrope (OFL, statické řezy v `assets/fonts`, plná čeština), barvy design systému.
- Obsah se skutečnými čísly stran: hlavní část se vykreslí dvakrát (1. průchod zjistí, kde sekce začínají, 2. průchod je vypíše; počet stran příloh je znám předem).
- Sekce: titulní strana + obsah, shrnutí firmy (text + klíčová čísla + údaje z registru), účel a plán využití peněz (z nabídky: cena, vlastní zdroje), plán splácení (tabulka po letech + sloupcový graf EBITDA vs. splátky; anuita s kalkulační sazbou, EBITDA bez růstu – konzervativně), finanční ukazatele (výsledovka po letech, rozvaha, ukazatele s postupem výpočtu), ESG, seznam příloh.
- Přílohy (`pdf-lib`): PDF se vloží stránky, fotky se umístí na A4, CSV/XLSX se převedou na tabulku; zaheslované nebo poškozené PDF nahradí stránka s vysvětlením. Každá příloha je označená „Příloha č. N“, celý soubor má „Strana X z Y“.
- Úložiště: stejný privátní bucket, cesta `{org}/{případ}/balicky/{uuid}.pdf`; náhled i stažení přes `/api/balicek/[id]` → RLS → audit (`package.view` / `package.download`) → podepsaný odkaz 60 s. Přiřazený poradce s 2FA má přístup přes RLS; jiný poradce ne (E2E).

## AI a texty

AI dostane jen fakta (registr, potvrzená čísla, zadání firmy) a návrh se kontroluje: žádná čísla mimo fakta, zakázané výrazy (banky, sliby), délka. Jeden opakovaný pokus, pak šablona. Chybějící fakta (zaměstnanci, zákazníci) AI ani šablona nevymýšlí – nechá výzvu k doplnění. Náklady do `ai_usage` (`draft`). Bez klíče (demo) šablona.

## Notifikace

Trigger na `case_status_history` vloží řádek do `notifications` pro všechny členy firmy (a přiřazeného poradce při předání). E-maily posílá `processNotificationEmails` hned po předání (`after()`) a z cronu `/api/cron/zpracuj-ulohy`. Text e-mailu je obecný (detail až v aplikaci). Demo: `/demo/posta`. Produkce: **[DOPLNIT] e-mailová služba v EU**.

## Bezpečnost a data

- Nové tabulky s RLS: `package_texts`, `esg_answers`, `generated_packages` (append-only), `notifications` (každý jen své). Testy v `supabase/tests/rls.test.ts`.
- Firma texty a ESG mění jen do předání (`case_editable_by_firm`); původní návrh AI nejde přepsat.

## Otevřené body

- **[DOPLNIT podle aktuálního vzoru ČBA]** přesné znění, pořadí a varianty otázek ESG; zařazení oborů podle CZ-NACE. Teď jsou otázky naše parafráze pro laiky.
- **[DOPLNIT]** pravidla přiřazování poradců (demo přiřadí poradkyni Lucii; jinak přiřadí admin), e-mailová služba, číselník CZ-NACE pro názvy oborů, právní text souhlasu s předáním.
- **[DOPLNIT podle praxe]** typické lhůty v „Co bude dál“.
- Náhled PDF v rámu funguje na desktopu; na mobilu se otevře celý soubor.
