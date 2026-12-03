# Design systém

> **Pocit:** důvěryhodné jako banka, moderní a příjemné jako nejlepší fintechy.
> **Zdroj pravdy:** tokeny v `src/app/globals.css` (Tailwind v4 `@theme`), komponenty v `src/components/ui/`.
> **Živá ukázka:** `/design` (jen ve vývoji, v produkci 404), náhled mobil + tablet na `/design/mobil`.
> **Kontrola:** `npm test` hlídá kontrast barevných dvojic, `npm run test:e2e` spouští axe na `/design` (mobil i desktop).

---

## 1. Vizuální směr

1. **Klidná sebejistota.** Hodně bílého prostoru, jedna silná barva, žádné přechody („AI gradienty“), žádné stock fotky. Důvěru budují čitelná čísla a jasné texty, ne dekorace.
2. **Čísla jsou hrdinové.** Částky velké, tučné, tabulkovými číslicemi, vždy se zdrojem. Barva čísla nikdy nenese význam sama.
3. **Jemná hloubka.** Tenké rámečky + velmi jemné tónované stíny (Stripe / Linear), střídmá zaoblení (10–14 px), žádné bubliny.
4. **Lidské detaily.** Vysvětlení „Co to znamená?“ u každého pojmu, krátké animace jen tam, kde vysvětlují změnu.

Zakázáno: šedé bankovní tabulky s mřížkou, fialovo-modré přechody, glassmorphism, ilustrace s podanýma rukama, emoji v UI, VERZÁLKY v nadpisech (verzálky jen u drobných štítků).

---

## 2. Barvy

### 2.1 Primární barva – 3 varianty

| Varianta | Hlavní odstín | Bílý text | Hodnocení |
|---|---|---|---|
| **A · Petrolej** ✅ doporučeno | `#0B5C5C` | 7,8 : 1 | Spojuje modrou (důvěra, stabilita) se zelenou (růst). Nepůsobí jako žádná z velkých českých bank a jasně se odlišuje od zelené pro úspěch. |
| B · Inkoustová modrá | `#2A39A8` | 9,3 : 1 | Nejsilnější „bankovní“ důvěra, ale zapadne mezi modré banky a fintechy. |
| C · Lesní zelená | `#196437` | 7,2 : 1 | „Růst a peníze“, ale koliduje se sémantickou barvou úspěchu (stav „schváleno“). |

**Aktuálně (2. 12. 2026): Tyrkys + korál** – na přání zadavatele inspirováno vizuálním stylem Partners Banky (jasná tyrkysová, korálová výzva k akci, velká zaoblení, extra tučné nadpisy). Jde jen o inspiraci: žádné logo, ilustrace, fotky ani texty Partners se nepoužívají a odstíny jsou vlastní, upravené pro kontrast WCAG AA (tyrkys `#0B7A86` s bílým textem 5,0 : 1, korál `#C9432D` 4,9 : 1). Původní varianty A–C níže zůstávají pro historii. Přepnutí na B/C = výměna škály `--color-petrol-*` a spuštění `npm test`.

### 2.2 Škály

**Petrolej (primární)** – `petrol-50 … 950`

| 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 950 |
|---|---|---|---|---|---|---|---|---|---|---|
| `#EEF8F7` | `#D3EEEB` | `#A8DCD7` | `#72C3BD` | `#3FA39E` | `#1E8784` | `#0F6F6E` | **`#0B5C5C`** | `#0B4A4B` | `#0A3C3D` | `#052526` |

**Neutrální** (lehce studená, tónovaná k primární) – `neutral-0 … 950`

| 0 | 25 | 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 950 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `#FFFFFF` | `#FBFCFC` | `#F5F7F7` | `#ECF0F0` | `#DCE2E3` | `#C2CBCD` | `#84919A` | `#69767B` | `#515D62` | `#3C464B` | `#283035` | `#161C20` | `#0B0F12` |

**Sémantické** – každá má 4 role: `50` plocha, `200` rámeček, `500` grafy a ikony na bílé (≥ 3 : 1), `700` text a ikony (≥ 4,5 : 1).

| | 50 | 200 | 500 | 700 |
|---|---|---|---|---|
| success | `#EDF8F1` | `#B9E3C8` | `#1F8A4C` | `#166C3B` |
| warning | `#FDF5E6` | `#F3D79E` | `#A86500` | `#8A4B06` |
| error | `#FDF0EF` | `#F4C4C0` | `#D0362D` | `#B3261E` |
| info | `#EEF4FD` | `#C3D6F6` | `#2F6FDC` | `#1F5CC4` |

### 2.3 Sémantické aliasy (používejte v komponentách)

| Token | Hodnota | Použití |
|---|---|---|
| `background` | neutral-50 | pozadí stránky |
| `surface` | neutral-0 | karty, inputy, dialogy |
| `surface-muted` / `surface-sunken` | neutral-50 / 100 | zvýraznění, zapuštěné plochy |
| `foreground` | neutral-900 | hlavní text |
| `muted-foreground` | neutral-600 | doplňkový text |
| `subtle-foreground` | neutral-500 | placeholder |
| `border` / `border-strong` | neutral-200 / 300 | oddělovače, rámečky karet |
| `input` | neutral-400 | rámeček formulářových polí (≥ 3 : 1) |
| `ring` | petrol-500 | focus |
| `primary` / `-hover` / `-active` | petrol-600 / 700 / 800 (tyrkys) | hlavní akce, odkazy |
| `accent` / `-hover` | coral-600 / 700 | hlavní výzva na veřejném webu (tlačítko `variant="accent"`), max. jedna na obrazovku |
| `primary-soft` / `-soft-foreground` | petrol-50 / 800 | jemné zvýraznění |
| `destructive` | error-700 | nevratné akce |

### 2.4 Ověřený kontrast (WCAG 2.2 AA)

Automaticky v `src/lib/design/contrast.test.ts` (26 dvojic). Výběr:

| Dvojice | Kontrast | Požadavek |
|---|---|---|
| foreground na surface | 17,2 : 1 | 4,5 |
| muted-foreground na background | 6,3 : 1 | 4,5 |
| placeholder (subtle) na surface | 4,7 : 1 | 4,5 |
| bílý text na primary | 7,8 : 1 | 4,5 |
| primary (odkaz) na background | 7,2 : 1 | 4,5 |
| input rámeček na surface | 3,2 : 1 | 3 (1.4.11) |
| focus ring na surface | 4,3 : 1 | 3 |
| sémantické 700 na 50 | 5,6–6,3 : 1 | 4,5 |
| sémantické 500 na surface | 4,4–4,9 : 1 | 3 |

**Pravidlo:** barva nikdy nenese význam sama (vždy ikona nebo text) – kvůli barvoslepým a čtečkám.

### 2.5 Tmavý režim
Zatím neřešen (cílová skupina, fáze MVP). Aliasy jsou připravené tak, aby šel doplnit předefinováním `--color-*` v `@media (prefers-color-scheme: dark)`. [DOPLNIT – rozhodnutí, zda je potřeba]

---

## 3. Typografie

- **Písmo:** [Manrope](https://github.com/sharanda/manrope) (OFL), variabilní 200–800. Moderní, geometrické, ale dobře čitelné v malých velikostech; výrazné a přitom klidné číslice. Ověřená plná čeština (ěščřžýáíéůúďťň, velká i malá, „“ –) a tabulkové číslice (`tnum`).
- **Načítání:** self-hosted přes `next/font/local` (`src/app/fonts/manrope-cz.woff2`, podmnožina Latin + Latin Extended, **35 kB**), `display: swap`, preload, metrikově upravený fallback Arial (bez posunu layoutu → CLS).
- **Úzká nedělitelná mezera** (U+202F) ve fontu není → formátovací funkce používají běžnou nedělitelnou mezeru U+00A0.

### Škála

| Role | Mobil | Desktop (≥ 640 px) | Řez | Prostrkání |
|---|---|---|---|---|
| Display | 40/48 | 56/60 | 700 | −0,025 em |
| H1 | 30/36 | 40/48 | 700 | −0,025 em |
| H2 | 24/32 | 30/36 | 700 | −0,015 em |
| H3 | 20/28 | 20/28 | 700 | −0,015 em |
| Body L | 18/28 | 18/28 | 400–600 | 0 |
| Body | 16/24 | 16/24 | 400 | 0 |
| Small | 14/20 | 14/20 | 400–500 | 0 |
| Overline / štítek | 12/16 | 12/16 | 600, verzálky | +0,025 em |

Pravidla: minimální velikost textu 12 px (jen štítky), běžný text 16 px (na mobilu zabrání i zoomu inputů v iOS). Nadpisy `text-wrap: balance`, odstavce `pretty`. Max. délka řádku textu ~70 znaků (`max-w-2xl`).

### Čísla a částky
- Třída **`nums`** = tabulkové číslice → částky pod sebou lícují.
- Částky formátuje **jen** `src/lib/format.ts`: `1 250 000 Kč`, rozpětí `1 200 000 – 1 800 000 Kč`, datum `30. 11. 2026`, desetinná čárka `1,45`, procenta `12,5 %`. Vše s nedělitelnými mezerami.
- V tabulkách čísla zarovnaná vpravo.

---

## 4. Prostor, tvary, mřížka

**Mezery:** základ 4 px (Tailwind `1` = 4 px). Doporučené kroky: 4, 8, 12, 16, 24, 32, 48, 64. Uvnitř komponent 8–16, mezi sekcemi 48–64.

**Zaoblení:**

| Token | Hodnota | Použití |
|---|---|---|
| `rounded-xs` | 4 px | značky v textu |
| `rounded-sm` | 6 px | badge, checkbox |
| `rounded-md` | 10 px | tlačítka, inputy |
| `rounded-lg` | 14 px | karty, alerty, dropzone |
| `rounded-xl` | 20 px | dialog, sheet |

**Stíny** (tónované do `neutral-900`, nízká opacita): `shadow-xs` inputy a karty, `shadow-sm` primární tlačítko, `shadow-md` vyzdvižená karta, `shadow-lg` popover/dialog/toast. `--shadow-focus` = jemná aura u inputu ve focusu.

**Breakpointy:** `sm` 640 · `md` 768 · `lg` 1024 · `xl` 1280 px. Navrhujeme od mobilu (375 px) nahoru.

**Mřížka:** utilita `grid-page` – 4 sloupce (mezera 16 px) → 8 sloupců od `md` (24 px) → 12 od `lg`. Kontejner `container-page`: max. 1 200 px, okraje 16 / 24 / 32 px. Formulářové kroky průvodce max. 560 px.

**Dotykové cíle:** výchozí ovládací prvky 44 px (WCAG 2.2 2.5.8 vyžaduje min. 24 px; my držíme 44 px kvůli mobilu).

---

## 5. Pohyb

| Token | Délka | Použití |
|---|---|---|
| `--duration-instant` | 100 ms | stisk |
| `--duration-fast` | 150 ms | hover, focus, checkbox |
| `--duration-base` | 200 ms | popover, dialog, select |
| `--duration-slow` | 300 ms | sheet, přechod kroků |
| `--duration-slower` | 600 ms | vyplnění skóre |

| Křivka | Hodnota | Použití |
|---|---|---|
| `--ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` | většina přechodů |
| `--ease-enter` | `cubic-bezier(0, 0, 0.2, 1)` | prvky, které se objevují |
| `--ease-exit` | `cubic-bezier(0.4, 0, 1, 1)` | prvky, které mizí (kratší než vstup) |
| `--ease-emphasized` | `cubic-bezier(0.3, 0, 0, 1.1)` | výjimečně – výsledek, oslava |

**Pravidla:** animujeme jen `opacity` a `transform` (výkon, INP). Žádné nekonečné animace kromě skeletonu a spinneru. **`prefers-reduced-motion: reduce`** → globálně v `globals.css` zkráceno na 0,01 ms (obsah se zobrazí okamžitě, nic se nepohybuje). Framer Motion jen pro jemné animace, které CSS nezvládne (zatím nepoužit).

---

## 6. Tón textu

### Vykáme. Proč

1. **Jde o peníze a osobní finanční data.** Vykání buduje důvěru a respekt; tykání u úvěru může působit podbízivě nebo neseriózně.
2. **Cílová skupina** – majitelé firem a živnostníci všech věkových skupin (často 40+), kteří s bankou i úřady komunikují vykáním.
3. **Konzistence s poradcem a bankou.** Firma přechází od aplikace k živému poradci; změna z tykání na vykání by drhla.
4. **Právní texty** (souhlasy, GDPR) se vykáním píšou vždy – jednotný tón v celé aplikaci.

Vykání ale **lidské, krátké a aktivní** – jako zkušený známý z oboru, ne jako úřad.

### Zásady
- Krátké věty, slovesa v činném rodě, nejdřív to důležité.
- Žádný žargon bez vysvětlení; pojmy mají „Co to znamená?“.
- Chyba = co se stalo + jak to opravit. Nikdy neobviňovat.
- Nikdy neslibovat schválení, sazbu ani výši. Odhad = „orientačně“.
- Tlačítka popisují výsledek akce („Předat poradci“), ne „OK“ / „Odeslat“.
- Rodově neutrálně, kde to jde („jste oprávněn/a“, lépe „máte oprávnění“).

### Příklady

| ✅ Dobře | ❌ Špatně |
|---|---|
| Nahrajte daňové přiznání za rok 2025. Najdete ho u své účetní nebo v datové schránce. | Nahrajte DPPO včetně příloh dle § 38m ZDP. |
| Tohle IČO neexistuje. Zkontrolujte prosím, jestli se v něm neskrývá překlep. | Chyba validace: neplatný kontrolní součet. |
| Orientačně můžete dosáhnout na 1 200 000 – 1 800 000 Kč. Nejde o příslib úvěru. | Gratulujeme! Máte schválený úvěr až 1,8 mil.! |
| Splátky by vám mohly dělat potíže – banky obvykle chtějí, aby zisk pokryl splátky aspoň 1,2krát. | Vaše DSCR je pod limitem. |
| Registr ARES teď neodpovídá. Nevadí – údaje můžete vyplnit ručně a pokračovat. | Error 503: Service Unavailable. |
| Předat poradci | Odeslat |
| Zatím jste nenahráli žádný dokument. Začněte daňovým přiznáním – z něj zjistíme nejvíc. | Žádná data. |

---

## 7. Komponenty

Všechny v `src/components/ui/`, postavené na Radix primitivech (shadcn/ui konvence: `cn()`, `cva`, `data-slot`). Registr shadcn nebyl z prostředí dostupný, komponenty jsou proto napsané ručně ve stejném stylu a dají se dál spravovat stejně.

| Komponenta | Soubor | Poznámky |
|---|---|---|
| Button | `button.tsx` | `primary` · `secondary` · `soft` · `ghost` · `destructive` · `link`; `sm` · `md` (44 px) · `lg` · `icon`; `loading` (spinner, `aria-busy`, šířka se nemění), `block`, `asChild`. Jen **jedno primární** tlačítko na obrazovce. |
| Field + Label | `field.tsx`, `label.tsx` | Popisek nad polem, nápověda, chyba s ikonou; automaticky propojí `id`, `aria-describedby`, `aria-invalid`. Označujeme **nepovinná** pole. |
| Input | `input.tsx` | Doplňky na začátku/konci (`startAdornment`, `endAdornment`). |
| IcoInput | `ico-input.tsx` | Jen číslice, max. 8; při vložení odstraní mezery a „CZ“; po platném IČO zelená fajfka. Validace `lib/ico.ts` (modulo 11). |
| MoneyInput | `money-input.tsx` | Celé Kč, tisíce oddělené během psaní, kurzor zůstává na místě, `inputMode="numeric"`, vrací `number \| null`. |
| Select | `select.tsx` | Radix Select, výška 44 px, položky min. 44 px. |
| Checkbox, CheckboxField | `checkbox.tsx` | Včetně `indeterminate`; `CheckboxField` s popiskem, popisem a chybou. |
| FileDropzone, UploadItem | `file-dropzone.tsx` | Hlavní ovládání tlačítkem (na mobilu i fotoaparát), drag & drop jen bonus; kontrola typu a velikosti s lidskou hláškou. `UploadItem`: nahrávání (průběh) → čtení → hotovo / chyba (zkusit znovu). |
| Stepper | `stepper.tsx` | „Krok X z Y · Název“ + „Dál: …“ (princip 3), segmentová lišta; od `md` seznam kroků; `aria-current="step"`. |
| WizardRoadmap | `../app/wizard-roadmap.tsx` | Roadmapa průvodce firmy (nahrazuje Stepper v průvodci): tečky + čára, mobil vodorovně, od `lg` svisle a sticky s popisem kroků. Animované „projetí“ čáry z předchozího kroku (420 ms na úsek, `sessionStorage`), hotové kroky jsou odkazy zpět, aktuální pulzuje; bez animace při `prefers-reduced-motion`. |
| PurposeTiles | `../app/purpose-tiles.tsx` | Radio dlaždice účelu s ikonou (`has-checked:`), `fieldset` + `legend`; řízená (kalkulačka) i neřízená (průvodce) varianta, volitelně „Osobní potřeba“. |
| ChoiceChips | `choice-chips.tsx` | Volba z 2–5 krátkých možností jako čipy (radio skupina, šipky), např. režim OSVČ, zajištění. |
| CountUp | `count-up.tsx` | Naběhnutí čísla (ease-out 900 ms); SSR a čtečka vidí konečnou hodnotu. |
| Karta poskytovatele | `(verejne)/banky/_components/bank-catalog.tsx` | Avatar s iniciálami, typ, štítek shody, sazba vpravo nahoře (velké číslo + „aktualizováno“), šedý blok faktů (4 sloupce / 2 na mobilu), citace „Zkušenosti našich poradců“ s levým pruhem, plusy (fajfka) a mínusy (pomlčka). |
| Simulátor | `kalkulacka-uveru/_components/calculator-deep.tsx` | Nativní `input type=range` (výška 44 px, `aria-valuetext`), velké číslo splátky v měkké petrolejové ploše, měřák krytí se značkami „minimum“ a „pohodlí“, barva + slovní verdikt (nikdy jen barva). |
| ProgressRing | `progress-ring.tsx` | Skóre 0–100, slovní úroveň (< 40 / 40–69 / ≥ 70), barva jen doplňuje text; `role="img"` s popisem. |
| ProgressBar | `progress-bar.tsx` | `role="progressbar"` s hodnotou. |
| StatCard | `stat-card.tsx` | Popisek, hodnota, nápověda, zdroj, InfoTooltip, stav (linka vlevo), načítání. |
| MoneyValue | `money-value.tsx` | Částka / rozpětí, velikosti `sm`–`xl`, „orientačně“, haléře, prázdná hodnota „—“. Rozpětí se láme jen u pomlčky. |
| SourceBadge | `source-badge.tsx` | `document` · `registry` · `user` · `advisor`, `needsReview` (AI s nízkou jistotou), volitelně klikací (otevře zdroj / opravu). |
| InfoTooltip | `info-tooltip.tsx` | „Co to znamená?“ – **popover na klik/klepnutí**, ne hover tooltip (funguje na mobilu, z klávesnice i se čtečkou). |
| EmptyState | `empty-state.tsx` | Ikona, nadpis, popis, jedna akce. |
| Skeleton, SkeletonText, LoadingRegion | `skeleton.tsx` | Skeleton je pro čtečky skrytý, `LoadingRegion` ohlásí „Načítáme…“. |
| Toast | `toast.tsx` | Sonner; jen potvrzení akcí. Důležité informace patří do Alertu. |
| Alert | `alert.tsx` | `info` · `success` · `warning` · `error` · `neutral`, titulek, akce, volitelné ohlášení (`announce`). |
| Dialog | `dialog.tsx` | Potvrzení; focus trap, Esc, návrat focusu. |
| Sheet | `sheet.tsx` | `bottom` (mobil, úpravy) a `right` (poradce, detail). |
| Badge, CaseStatusBadge | `badge.tsx`, `case-status-badge.tsx` | Všech 12 stavů případu z `docs/user-flows.md` – vždy ikona + text. |
| DataTable | `data-table.tsx` | TanStack Table v9, řazení s `aria-sort`, čísla vpravo, skrývání sloupců na menších displejích, stavy načítání a prázdná; na mobilu karty (`renderMobileCard`). |
| Card, Spinner | `card.tsx`, `spinner.tsx` | Základní stavební prvky. |

---

## 8. Přístupnost (WCAG 2.2 AA)

- Kontrast ověřen testem (kap. 2.4) i axe na `/design` (mobil + desktop, včetně otevřeného selectu, popoveru, dialogu, sheetu, toastu a stavů tabulky).
- Viditelný focus: 2px obrys `ring` s odsazením 2 px (`:focus-visible`), u inputů změna rámečku + aura.
- Popisky vždy viditelné (ne jen placeholder), chyby propojené přes `aria-describedby`.
- Ikony dekorativní (`aria-hidden`), ikonová tlačítka mají `aria-label`.
- Stav nikdy jen barvou; skóre má slovní úroveň; badge stavů mají ikonu i text.
- `lang="cs"`, nadpisy v pořadí, landmarky (`header`, `nav`, `main`).
- Reduced motion respektován globálně.

## 9. Otevřené body
- [DOPLNIT] Potvrdit paletu Tyrkys + korál a s Partners ověřit, že podobnost stylu nevadí (souhlas se zněním webu).
- [DOPLNIT] Logo a název aplikace (`{{NAZEV}}`) – ovlivní hlavičku a favicon.
- [DOPLNIT] Tmavý režim ano/ne.
- [DOPLNIT] Ilustrace/ikonografie pro prázdné stavy (zatím ikony lucide v kruhu).
