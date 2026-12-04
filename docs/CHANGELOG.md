# Changelog

Formát podle [Keep a Changelog](https://keepachangelog.com/cs/1.1.0/), data ve tvaru RRRR-MM-DD.

## [Nevydáno]

### Přidáno – ARES v kalkulačce (2026-12-04)
- IČO je v kalkulačce první (nepovinné) pole s tlačítkem „Načíst údaje z ARES“. Načte název, právní formu, obec a datum vzniku; rok vzniku doplní do „Rok, kdy jste začali podnikat“ (jen když ho uživatel nezadal). U OSVČ otevře zpřesnění, aby si uživatel vybral daňový režim, a volbu „Nejsem OSVČ“ přejmenuje na „Zatím nevybráno“. Forma podnikání z ARES se použije i v „Kdo by vás mohl financovat“.
- Obrat a zisk ARES neobsahuje – karta to říká a uživatel je zadává dál sám.
- `GET /api/ares/[ico]`: platné IČO (kontrolní součet), limit 20 vyhledání za hodinu na IP, stejná cache (24 h, výpadek 5 min), limity odchozích dotazů a monitoring jako průvodce. Vrací jen veřejný výřez (`lib/registry/public-company.ts`) – bez DIČ a osob.
- IČO se odešle jen po kliknutí na tlačítko; text pod formulářem to uvádí. Výpadek ARES kalkulačku nezastaví.
- Testy: unit (veřejný výřez, rok vzniku), audit autorizace (nová veřejná trasa), E2E (firma, OSVČ, výpadek, axe).
- ARES ověřen proti živé službě: opraveno čtení funkce statutára (`clenstvi.funkce`), normalizace mezer v názvu, další kódy právních forem. Ukázková IČO, která patřila skutečným firmám, nahrazena neexistujícími. Volba `DEMO_LIVE_ARES=true` – demo načte skutečný ARES pro libovolné IČO mimo ukázkové firmy.

### Přidáno – přehled bank a kalkulačka do hloubky (2026-12-03)
- Veřejná stránka `/banky` „Banky a financování pro firmy“: karty poskytovatelů s orientačním rozpětím sazeb (s datem ověření), výší, splatností, požadovanou délkou podnikání, OSVČ, obvyklou dobou vyřízení, produkty, „Zkušenosti našich poradců“ a body „Co oceňujeme / Na co si dát pozor“. Filtr podle účelu, částky, formy podnikání a délky podnikání; řazení podle shody, sazby nebo rychlosti. Prázdný stav, skeleton, upozornění „Ukázka – smyšlená data“ v demu. Odkaz v hlavičce, patičce a sitemap.
- Migrace `20261203100000_verejny_prehled_bank.sql`: veřejné sloupce v `bank_providers` (zveřejnit, sazba od–do, datum ověření, dny vyřízení, veřejné shrnutí, plusy, mínusy) a funkce `public_bank_catalog()` – vrací jen zveřejněné aktivní řádky a jen veřejné sloupce (bez interních poznámek a min. skóre). Spouští ji jen server; anon/authenticated nemají právo ji volat. RLS test.
- `GET /api/banky` – veřejný přehled (cache 5 min) pro párování v prohlížeči.
- Kalkulačka: simulátor „Co kdyby“ – posuvníky výše a doby splácení, měsíční splátka v rozpětí sazeb, úroky celkem, kolik měsíčně zbude, měřák krytí splátek (DSCR) s verdiktem „Pohodlné / Na hraně / Příliš vysoká splátka“ a nejvyšší částka, kterou zisk unese (tlačítko „Nastavit tuto částku“). Deterministicky v `lib/scoring/simulator.ts`, sazby v `config.ts` → `simulatorRates`, `comfortDscr` [DOPLNIT s garantem]; verze výpočtu 2026-12-03.2.
- Kalkulačka: „Kdo by vás mohl financovat“ – až 3 poskytovatelé z přehledu podle účelu, částky ze simulátoru, splatnosti, délky podnikání a OSVČ. Páruje se v prohlížeči, zadaná čísla nikam neodcházejí.
- Administrace poskytovatelů: sekce „Veřejný přehled /banky“ (zveřejnit, sazby, datum ověření, vyřízení, veřejné shrnutí, plusy a mínusy – jeden bod na řádek).
- Úvod: nová sekce „Kdo půjčuje firmám a za kolik“ s ilustrací přehledu.
- Testy: unit (simulátor, formát sazeb, řazení), RLS (veřejná funkce), E2E (/banky, simulátor, API bez interních sloupců), axe na /banky.
- `docs/obchodni-model.md` – možnosti výdělku a právní otázky k ověření.

### Přidáno – zpřesnění kalkulačky (2026-12-03)
- Nepovinná sbalená sekce „Zpřesnit výpočet“ (5 povinných údajů zůstává, výsledek dál za minutu): rok zahájení podnikání, odpisy, režim OSVČ (skutečné výdaje / paušální výdaje / paušální daň), vlastní zdroje na investici (jen u strojů a nemovitostí), zajištění nemovitostí, obrat za předchozí rok.
- Výpočet (deterministický, bez AI): odpisy se přičtou k zisku pro výpočet splátek; paušální daň počítá opatrněji; vlastní zdroje omezí investiční úvěr na (1 − minimální podíl) investice; zajištění nemovitostí zvedne strop podle obratu; krátká historie a výrazný pokles obratu ubírají body (podnikání < 12 měsíců = skóre nejvýš 39 a leasing na prvním místě).
- Výsledek ukazuje „Co zpřesnění změnilo“: skóre a horní hranici oproti výpočtu jen z povinných údajů a srozumitelné vysvětlení každého vlivu.
- Výběr účelu v kalkulačce jako dlaždice (sdílená komponenta s průvodcem), nová komponenta `ChoiceChips`.
- Všechny nové hranice jsou v `config.ts` → `refinement` s označením [DOPLNIT s garantem]; verze výpočtu 2026-12-03.1.

### Změněno – celková revize UI/UX (2026-12-03)
- Kroužek skóre: písmo se přizpůsobí velikosti, u malých kroužků je slovní úroveň pod kroužkem (dříve přetékala přes čáru, např. v náhledu na úvodu).
- Úvod: náhled výsledku se vejde i na úzké telefony (320 px), plovoucí notifikace „Výpis z účtu přečten“, druhé tlačítko v hero s obrysem.
- Mobilní hlavička aplikace na jeden řádek (značka + navigace + odhlášení), zvýraznění aktuální sekce (`aria-current="page"`).
- Dokumenty: hlavní tlačítko místo šedého neaktivního stavu říká, co chybí („Nahrajte ještě 3 povinné dokumenty“, „Zkontrolovat přečtená čísla“) a vede k tomu; bez druhého prázdného stavu; vzorové dokumenty sbalené.
- Výsledek: informace o požadované částce jako barevný štítek, zarovnání na mobilu.
- Můj případ: hotové kroky časové osy s fajfkou, karta poradce s iniciálami a tlačítky Napsat / Zavolat.
- Poradce: na mobilu kompaktní filtry, klávesové zkratky jen od tabletu.

### Opraveno – celková revize UI/UX
- Vodorovné posouvání stránky u poradce (mobil) a v administraci (mobil i tablet): skryté popisky pro čtečky v tabulkách „utíkaly“ mimo posuvný kontejner.
- Administrace na tabletu: navigace se nevešla do hlavičky (teď samostatný řádek do 1280 px).

### Změněno – UX audit (2026-12-03)
- Roadmapa průvodce místo proužkového stepperu: tečky a čára, na desktopu svisle v levém sloupci s popisem kroků, animované „projetí“ čáry na další krok (respektuje omezení pohybu), hotové kroky klikatelné zpět.
- Účel úvěru jako dlaždice s ikonami místo rozbalovacího seznamu; rychlé volby částky.
- Skóre na výsledku naběhne od nuly souběžně s kruhem.
- Kompaktní demo pruh na mobilu.
- Celý audit a návrhy: `docs/ux-audit.md`.

### Opraveno – UX audit
- Stránka případu: krok „Výsledek hotový“ se zobrazoval jako nesplněný; po předání poradci se nabízelo „Připravit balíček“.
- Demo data: zdvojený záznam historie a upozornění u předaných případů.

### Změněno – nový vizuální styl (2026-12-02)
- Paleta Tyrkys + korál inspirovaná stylem Partners Banky (bez převzetí loga, ilustrací a textů): jasně tyrkysové tlačítka a velký tyrkysový blok na úvodu, korálová hlavní výzva v hlavičce, čistší neutrální šedé, větší zaoblení, extra tučné nadpisy. Stejné barvy v PDF balíčku a OG obrázcích.
- Test kontrastu nově hlídá světlý i tmavý režim zvlášť (dříve hodnoty tmavého režimu přepisovaly světlé) a korálové barvy.

### Přidáno – fáze 12: kvalita a provoz (2026-12-01)
- E2E celé cesty kalkulačka → registrace → IČO → nahrání → potvrzení → výsledek → balíček → předání → poradce změní stav → firma vidí změnu (mobil i desktop).
- Přístupnost: axe na všech stránkách, kontrola jednoho `main`/H1 a přetékání, testy klávesnice a struktury pro čtečky; postup ruční kontroly se čtečkami v `docs/pristupnost.md`.
- Výkon: Lighthouse CI (`npm run lhci`, LCP ≤ 2,5 s, CLS ≤ 0,1, TBT ≤ 200 ms jako laboratorní náhrada INP) a rozpočet velikosti JS (`npm run bundle:size`).
- GitHub Actions: `ci.yml` (typy, lint, testy, E2E, build, výkon, bezpečnost) a `deploy.yml` (náhled z PR v demo režimu, staging a produkce jen z `main` se schválením, migrace pro každé prostředí). `docs/prostredi.md`.
- Kontrola proměnných prostředí při startu (Zod), oddělení staging/produkce přes `SUPABASE_PROJECT_REF`, pruh „Testovací prostředí“.
- Cookieless trychtýř (7 kroků, bez osobních údajů) a interní přehled konverzí `/admin/trychtyr`; přehled zdraví služeb `/admin/provoz`.
- Monitoring: Sentry bez SDK s čištěním osobních údajů, hranice chyb v prohlížeči, upozornění při opakovaných výpadcích registrů, AI a e-mailu, `/api/zdravi` pro hlídání dostupnosti.
- `docs/launch-checklist.md`.

### Opraveno – fáze 12
- Stránka potvrzení hodnot na mobilu přetékala do strany (tabulka náhledu) a překrývala tlačítko „Hotovo“.
- Odkaz „Přeskočit na obsah“ nebyl první zastávkou tabulátoru; demo pošta neměla oblast `main`.
- Kalkulačka: validace (Zod) se načítá až při první interakci – blokování hlavního vlákna 340 → 190 ms; text „Zadaná čísla nikam neukládáme ani neodesíláme“ (anonymní událost trychtýře neobsahuje údaje z formuláře).

### Bezpečnost – fáze 11: audit (2026-12-01)
- Druhé kolo: demo pošta izolovaná mezi prohlížeči (SEC-24), IP adresy v auditu jen pro server (SEC-26), registrace neprozradí existující účet (SEC-23), jednorázový 2FA kód v demu (SEC-25).
- Audit a opravy podle `docs/security-review.md` (SEC-01 až SEC-16): limity pokusů pro přihlášení, 2FA, odkaz e-mailem, registraci a pozvánky; past na roboty; oprava otevřeného přesměrování; zákaz veřejného záložního tajemství v produkci; ochrana CSV exportu; bezpečnostní hlavičky (CSP, HSTS, X-Frame-Options, Referrer-Policy, Permissions-Policy); kontrola původu u API; strop nákladů a volání AI na případ; čištění logů a připravený scrubbing pro Sentry; retence technických dat; zúžení oprávnění databázových funkcí; upozornění poradců jen s 2FA.
- Testy: automatická kontrola RLS všech tabulek pro všechny role i anonymní API, statický test autorizace Server Actions a API tras, E2E bezpečnosti (hlavičky, CSP, CSRF, přesměrování, podvržená ID, roboti), sken tajemství v klientském kódu a historii gitu (`npm run security:secrets`).
- Oprava: bez AI teď dokument dostane pole k ručnímu vyplnění.
- Aktualizace závislostí (React 19.3.1, Supabase, Anthropic SDK, Tailwind).

### Přidáno – fáze 10: aplikace poradce (2026-11-30)
- Přehled případů: kanban i tabulka, hledání, filtry, zvýraznění případů po lhůtě a úkolů po termínu, upozornění, klávesové zkratky, volitelný tmavý režim.
- Detail případu na jedné stránce: profil firmy, čísla se zdroji, dokumenty s náhledem, analýza, balíčky, návrh poskytovatelů, evidence obchodu, úkoly s termínem, interní poznámky, historie a audit; rychlé akce přechodů stavu s důvodem.
- Povinné rozhodnutí poradce u „Možný spotřebitelský účel“.
- Matice poskytovatelů v administraci a návrh vhodných poskytovatelů u případu (jen pro poradce).
- Notifikace: nový případ, doplněný dokument, blížící se termín úkolu.
- Příprava týmů (vedoucí týmu vidí případy týmu) – datově a v RLS.
- Demo: smyšlené případy poradkyně ve všech fázích a ukázková matice. `docs/poradce.md`.

### Přidáno – fáze 9: balíček pro banku, ESG a předání poradci (2026-11-30)
- PDF balíček jedním klikem (@react-pdf/renderer, písmo Manrope, čeština): titulní strana s obsahem a čísly stran, shrnutí firmy, účel a využití peněz, plán splácení s grafem, finanční ukazatele, ESG, seznam příloh a přílohy spojené do jednoho PDF, číslování „Strana X z Y“.
- Návrhy textů (AI jen z dat, s kontrolou čísel; jinak šablona) a jednoduchý editor s výzvami k doplnění.
- ESG dotazník jako průvodce lidskou řečí s předvyplněním a exportem do PDF a CSV (znění [DOPLNIT podle vzoru ČBA]).
- Verze balíčků, stažení a náhled přes krátkodobé podepsané odkazy s auditem, přístup přiřazeného poradce.
- Obrazovka „Váš balíček je připraven“ (co je hotovo / chybí, verze) a předání poradci se souhlasem.
- Stránka stavu případu s časovou osou a kontaktem na poradce; notifikace při změně stavu (v aplikaci + e-mail).
- Tabulky `package_texts`, `esg_answers`, `generated_packages`, `notifications` + RLS testy; E2E celého toku; `docs/balicek.md`.

### Přidáno – fáze 8: výpočet připravenosti a výsledek (2026-11-30)
- `src/lib/analysis`: deterministický výpočet z potvrzených hodnot – EBITDA (u OSVČ náhrada), zadlužení, dluh/EBITDA, DSCR včetně nového úvěru, trend tržeb, likvidita a sezónnost z výpisů; maximální rozumná splátka a rozpětí úvěru pro různé splatnosti; skóre 0–100 z vážených kritérií se stropy za závažné překážky.
- Doporučení typu financování (provozní a investiční úvěr, kontokorent, leasing, faktoring, záruka NRB) a „Co zlepšit“ seřazené podle dopadu – vše podle pravidel v konfiguraci.
- Tabulka `bank_rules` (verzovaná pravidla, koncept → publikace) a `/admin/pravidla` s náhledem dopadu na vzorové firmy; tabulka `analyses` (uložené výsledky, append-only).
- AI shrnutí jen z vypočtených čísel s kontrolou (žádná nová čísla, sliby ani banky), záložní šablona.
- Výsledková obrazovka: skóre, orientační rozpětí, upozornění „odhad, ne nabídka“, tři karty, shrnutí, „Co zlepšit“, detail výpočtu se zdroji a vysvětlivkami, akce „Připravit balíček pro banku“ a „Probrat s poradcem“.
- Demo účet `martina.svobodova@demo.cz` s potvrzenými podklady; nové vzorové dokumenty (výsledovka 2024, nabídka na pec).
- Testy: pět fiktivních firem s očekávanými výsledky, kontrola AI textu, RLS, E2E. `docs/vypocet.md`.

### Přidáno – fáze 6–7: dokumenty a AI vytěžení (2026-11-30)
- Nahrávání dokumentů: přetažení, výběr souboru, focení z mobilu; PDF, JPG, PNG, XLSX, CSV; limit velikosti; kontrola typu podle obsahu (ne přípony); duplicity podle sha256; privátní úložiště a podepsané odkazy s platností 60 s.
- Typy dokumentů (daňové přiznání, rozvaha, výsledovka, výpis z účtu, přehled úvěrů a leasingů, nabídka/faktura, ostatní) – aplikace typ odhadne, uživatel může změnit.
- Vytěžení přes Claude API na pozadí (fronta úloh, stav v UI): Zod schéma pro každý typ, zdroj (strana, citace) a jistota u každé hodnoty, null místo odhadu, ochrana proti vloženým instrukcím, validace a jeden opakovaný pokus, pak ruční zadání; náklady na AI po případech.
- Kontrolní obrazovka: hodnoty vedle náhledu dokumentu se zvýrazněním, nízká jistota žlutě, potvrzení nebo oprava jedním klikem; do výpočtu jde jen potvrzená hodnota.
- Kontrolní seznam dokumentů podle typu firmy a účelu úvěru s vysvětlením, kde dokument získat.
- Mazání dokumentů, audit zobrazení, stažení a změn.
- Fiktivní vzorové dokumenty včetně dvou se škodlivou instrukcí; unit, RLS a E2E testy; skript `npm run eval:extraction` pro měření se skutečným API.
- `docs/dokumenty.md`.

### Změněno
- `FileDropzone`: tlačítko „Vyfotit dokument“ na mobilu, záložní kontrola podle přípony (CSV bývá bez MIME).

### Přidáno – fáze 5: firma a registry (2026-11-30)
- Profil firmy podle IČO: ARES (název, právní forma, sídlo, vznik, CZ-NACE, DIČ, statutáři), insolvenční rejstřík (ISIR), registr plátců DPH (nespolehlivý plátce), odkaz do sbírky listin u s.r.o. a a.s.
- Každá služba jako samostatný modul s testy a ošetřením výpadku; cache 24 h, rate limiting, timeouty; při výpadku ARES ruční vyplnění.
- Karta firmy se zdrojem u každého údaje a možností opravy; klidná, srozumitelná upozornění.
- OSVČ: otázka na daňový režim a podklady přes daňová přiznání.
- Krok 2: účel, popis a částka; deterministická detekce možného spotřebitelského účelu → předání poradci (`k_posouzeni`).
- Náhled kroku 3 (seznam podkladů podle typu firmy).
- Komponenty `Textarea` a `NativeSelect` napojené na popisky (oprava přístupnosti).
- `docs/registry.md` – stav ověření rozhraní a body [OVĚŘIT].

### Přidáno – fáze 3: účty, role, souhlasy a RLS (2026-11-30)
- Migrace Supabase: organizace, profily, členství, firmy, případy, historie stavů, verze souhlasů, souhlasy, audit, pozvánky, GDPR žádosti; RLS na všech tabulkách od začátku; přechody stavů jen přes databázovou funkci.
- Registrace firmy: e-mail, jméno, telefon (nepovinný), magic link nebo heslo; po potvrzení rovnou krok IČO.
- Poradci a admini jen na pozvánku, povinné dvoufázové ověření (TOTP), vynucené i v RLS (aal2).
- Verzované souhlasy (zpracování, předání poradci, marketing) s logem udělení i odvolání (uživatel, verze, čas, IP).
- Moje data: export ZIP (JSON + soubory), odvolání souhlasů, žádost o výmaz, přehled přístupů.
- Proxy (ochrana tras podle role) + serverová kontrola v každé stránce a Server Action.
- Krok 1 průvodce (IČO, registr – v demu smyšlená data), poradce: přiřazené případy, admin: pozvánky a přiřazení.
- Demo režim (`DEMO_MODE=true`): PGlite se stejnými migracemi a RLS, smyšlené účty, demo pošta.
- Testy: 83 testů RLS (PGlite), TOTP podle RFC 6238, E2E registrace/rolí/2FA/pozvánek/Moje data.

### Přidáno – fáze 4: veřejný web (2026-11-30)
- Landing page `/` (hero s ukázkou produktu, 3 kroky, pro koho, co dostanete, proč zdarma, důvěra, FAQ, sticky CTA na mobilu).
- Kalkulačka `/kalkulacka-uveru`: 5 polí, okamžitý výsledek (rozpětí, skóre, 3 doporučení), deterministický výpočet `src/lib/scoring` s konfigurovatelnými parametry a 20 unit testy.
- 5 SEO průvodců v MDX (1 200–1 330 slov), `/clanky`, interní prolinkování, drobečky.
- Technické SEO: metadata, canonical, Open Graph, generované OG obrázky, JSON-LD, sitemap, robots, statické generování.
- Šablony právních stránek a „Kdo jsme“ (noindex do doplnění), zástupná `/registrace`, 404.
- Cookieless analytika (Plausible) s událostmi `calculator_started`, `calculator_completed`, `signup_started`.
- E2E testy veřejného webu (axe na 12 stránkách × mobil/desktop, SEO kontroly, průchod kalkulačkou, události).
- `npm run content:check`, `docs/verejny-web.md`.

### Změněno
- Toaster jen na stránkách, které ho potřebují (méně JS na veřejném webu).
- Field: mezera před „(nepovinné)“ v přístupném názvu pole.

### Přidáno – fáze 2: základ projektu a design systém (2026-11-30)
- Next.js 16 (App Router, TypeScript strict, Cache Components), Tailwind CSS v4, ESLint + Prettier (řazení Tailwind tříd).
- Design tokeny v `src/app/globals.css`: primární barva Petrolej, neutrální a sémantické škály, typografie, zaoblení, stíny, mřížka, motion, `prefers-reduced-motion`.
- Písmo Manrope self-hosted přes `next/font/local` (podmnožina s plnou češtinou, 35 kB).
- Komponenty v `src/components/ui/`: Button, Field/Label/Input, IcoInput, MoneyInput, Select, Checkbox, FileDropzone + UploadItem, Stepper, ProgressRing, ProgressBar, StatCard, MoneyValue, SourceBadge, InfoTooltip, EmptyState, Skeleton, Toast, Alert, Dialog, Sheet, Badge, CaseStatusBadge, DataTable, Card, Spinner.
- `src/lib/format.ts` (české formáty částek, dat, čísel), `src/lib/ico.ts` (validace IČO).
- Stránka `/design` a `/design/mobil` se všemi komponentami ve všech stavech (jen ve vývoji, v produkci 404).
- Testy: Vitest (formáty, IČO, kontrast 26 barevných dvojic), Playwright + axe (WCAG 2.2 AA na mobilu i desktopu, chování IČO, částky, dialogu a tabulky).
- Dokumentace `docs/design-system.md`.

### Přidáno – fáze 1: zadání (2026-11-30)
- `CLAUDE.md`, `docs/PRD.md`, `user-flows.md`, `sitemap.md`, `data-model.md`, `architecture.md`, `roadmap.md`.
