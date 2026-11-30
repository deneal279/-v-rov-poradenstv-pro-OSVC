# PRD – {{NAZEV}}: platforma úvěrové připravenosti pro malé firmy

> Stav: návrh v1 · Vlastník: [DOPLNIT] · Poslední úprava: 30. 11. 2026
> Zdroj pravdy pro principy a pravidla je `CLAUDE.md`. Tento dokument je rozvádí do produktového zadání.

---

## 1. Problém

Malá firma nebo OSVČ, která potřebuje úvěr, dnes:

- neví, **jestli má vůbec šanci** a kolik si realisticky může půjčit,
- neví, **jaké podklady** banka chce, a posílá je po kouskách e-mailem,
- obchází několik bank a u každé vyplňuje totéž,
- nerozumí bankovním pojmům (DSCR, zajištění, kovenanty, EBITDA),
- dozví se o zamítnutí po týdnech, často bez vysvětlení.

Poradce (vázaný zástupce finanční skupiny) dnes tráví většinu času **sběrem a kontrolou podkladů**, ne sjednáním úvěru.

## 2. Řešení v jedné větě

Firma zadá IČO a nahraje doklady → aplikace deterministicky spočítá úvěrovou připravenost, odhadne realistickou výši a typ podnikatelského úvěru, ukáže, co chybí, a vygeneruje balíček podkladů → případ převezme poradce a úvěr sjedná. Základní služba je pro firmu zdarma.

## 3. Cíle

### Produktové cíle
1. **Jasná odpověď do 15 minut** od registrace (při nahraných základních dokladech).
2. **Kompletní a zkontrolovaný balíček** pro banku bez e-mailového ping-pongu.
3. **Úspora času poradce** – kontrola připraveného případu místo sběru podkladů.
4. **Důvěra** – každé číslo má zdroj, nic se neslibuje, data jsou v bezpečí.

### Byznysové cíle
- Generovat kvalifikované případy podnikatelských úvěrů pro poradce. Model příjmů: [DOPLNIT – provize od bank / finanční skupiny? jiné?]
- Organický růst přes SEO stránky a kalkulačku.

### Mimo rozsah (non-goals)
- Spotřebitelské úvěry a hypotéky na bydlení.
- Automatické čtení bankovních účtů (open banking) – vyžaduje licenci.
- Rozhodování o úvěru nebo příslib schválení, sazby či výše.
- Přímé podání žádosti do banky přes API banky (v1 podává poradce).

## 4. Persony

### 4.1 Petr – jednatel s.r.o., 15 zaměstnanců
- **Firma:** strojírenská zakázková výroba, obrat ~28 mil. Kč, podniká 9 let.
- **Potřeba:** investiční úvěr ~3 mil. Kč na nový CNC stroj, případně provozní úvěr na předfinancování zakázky.
- **Bolest:** nemá čas, účetnictví vede externí účetní, nerozumí, proč banka chce „rozvahu za dva roky a průběžné výkazy“.
- **Zařízení:** mobil přes den, notebook večer.
- **Úspěch pro něj:** „Za večer vím, kolik můžu dostat, co mám poslat a kdo to za mě dotáhne.“
- **Obavy:** že data skončí u konkurence, že ho budou otravovat telefonáty, že to bude zbytečné.

### 4.2 Tomáš – OSVČ instalatér
- **Podnikání:** živnostník 4 roky, sám + občas výpomoc, obrat ~1,6 mil. Kč, výdaje paušálem. [DOPLNIT – je v režimu paušální daně? Pak nepodává daňové přiznání a příjem se dokládá jinak.]
- **Potřeba:** úvěr ~400 000 Kč na dodávku a nářadí.
- **Bolest:** papíry „někde má“, daňové přiznání mu dělá známá, slovům jako „DSCR“ nerozumí. Z banky ho už jednou odmítli bez vysvětlení.
- **Zařízení:** téměř výhradně mobil, fotí doklady telefonem.
- **Úspěch pro něj:** „Řekne mi to na rovinu, jestli to má cenu, a co mám udělat, aby to vyšlo.“
- **Riziko:** smíšení osobního a podnikatelského účelu (např. auto i pro rodinu) → nutná kontrola spotřebitelského účelu.

### 4.3 Lucie – poradkyně (vázaná zástupkyně finanční skupiny)
- **Práce:** 20–40 aktivních případů, spolupracuje s několika bankami.
- **Potřeba:** rychle poznat, které případy jsou zralé k podání, a co komu chybí.
- **Bolest:** neúplné podklady, opakované dotazy, ruční přepisování čísel z výkazů.
- **Zařízení:** desktop (hlavně), mobil na rychlou kontrolu stavu.
- **Úspěch pro ni:** „Otevřu případ, vidím skóre, zdroj každého čísla, chybějící podklady a doporučené banky. Za 10 minut vím, co dál.“

### 4.4 Admin (provozovatel platformy)
- Spravuje matici bank (`bank_rules`), texty v UI a souhlasů, uživatele a přiřazení poradců.

## 5. Uživatelské příběhy a akceptační kritéria

Formát: *Jako … chci … abych …* + akceptační kritéria (AK). Všechny příběhy navíc musí splnit **Definition of Done** z `CLAUDE.md`.

### Epika A – Kalkulačka a vstup

**A1. Orientační kalkulačka bez registrace**
Jako majitel firmy chci bez registrace zadat pár údajů a zjistit orientační výši úvěru, abych věděl, jestli má smysl pokračovat.
- AK1: Max. 5 vstupů (forma podnikání, roky podnikání, roční obrat, roční zisk / příjem, požadovaná částka + účel).
- AK2: Výsledek je **rozpětí** (např. „orientačně 1 200 000 – 1 800 000 Kč“), nikdy jedno přesné číslo.
- AK3: U výsledku je viditelné upozornění, že nejde o příslib úvěru.
- AK4: Výpočet je deterministický, běží okamžitě (bez serveru) a je pokrytý unit testy.
- AK5: Pokud účel zní jako osobní spotřeba, kalkulačka zobrazí vysvětlení, že služba je jen pro podnikatelské úvěry.
- AK6: Hlavní tlačítko „Zjistit přesně – zdarma“ vede na registraci a vstupy se po registraci předvyplní.

**A2. Registrace**
Jako majitel firmy chci se zaregistrovat e-mailem bez hesla (magic link), abych nemusel nic vymýšlet.
- AK1: Registrace vyžaduje e-mail a souhlas se zpracováním osobních údajů (verzovaný, zalogovaný).
- AK2: Marketingový souhlas je samostatný a nepovinný.
- AK3: Po ověření e-mailu se uživatel dostane přímo na krok „IČO“.

### Epika B – Firma a data z registrů

**B1. Zadání IČO**
Jako majitel firmy chci zadat jen IČO a mít údaje o firmě vyplněné automaticky.
- AK1: IČO se validuje (8 číslic + kontrolní součet) ještě před odesláním.
- AK2: Údaje se načtou z ARES (název, sídlo, právní forma, datum vzniku, CZ-NACE, statutární orgán).
- AK3: Zobrazí se kontroly: insolvenční rejstřík, nespolehlivý plátce DPH. [DOPLNIT – které další registry?]
- AK4: U každého údaje je uveden zdroj („ARES, načteno 30. 11. 2026“).
- AK5: Uživatel potvrdí, že je oprávněn za firmu jednat. [DOPLNIT – způsob ověření]
- AK6: Chyba ARES (výpadek) → srozumitelná hláška + možnost vyplnit ručně a pokračovat.

### Epika C – Dokumenty

**C1. Seznam potřebných podkladů na míru**
Jako majitel firmy chci vidět přesný seznam, co mám nahrát, podle typu mé firmy a úvěru.
- AK1: Checklist se generuje podle právní formy (s.r.o. / OSVČ / jiná), daňového režimu a typu úvěru.
- AK2: U každé položky je vysvětlení „Co to je a kde to najdu“.
- AK3: Stav každé položky: chybí / nahráno / zpracovává se / zkontrolováno / nepotřebuji.

**C2. Nahrání dokumentů**
Jako majitel firmy chci nahrát dokumenty z mobilu i počítače (i fotkou), abych to stihl hned.
- AK1: Podporované formáty: PDF, JPG, PNG, HEIC [DOPLNIT – XLSX/CSV výpisů?]. Limit velikosti [DOPLNIT, návrh 20 MB].
- AK2: Ukazatel průběhu nahrávání, možnost nahrát víc souborů najednou.
- AK3: Soubory jsou v privátním úložišti; náhled jen přes krátkodobou podepsanou URL.
- AK4: Po nahrání se automaticky spustí vytěžení; uživatel může mezitím pokračovat.

**C3. Kontrola vytěžených hodnot**
Jako majitel firmy chci vidět, co aplikace z dokumentů přečetla, a opravit to, pokud je to špatně.
- AK1: Každá hodnota má zdroj (dokument, strana, období).
- AK2: Hodnota jde opravit; oprava se uloží jako nová verze, původní hodnota zůstane v historii.
- AK3: Hodnoty s nízkou jistotou vytěžení jsou zvýrazněné k potvrzení.
- AK4: Obsah dokumentu nikdy neovlivní chování AI (ochrana proti prompt injection) – ověřeno testem s „otráveným“ dokumentem.

### Epika D – Výsledek

**D1. Úvěrová připravenost**
Jako majitel firmy chci jasnou odpověď, jak na tom jsem, abych se mohl rozhodnout.
- AK1: Skóre připravenosti 0–100 + slovní úroveň (např. „Dobře připraveno“).
- AK2: Rozpis faktorů skóre (co pomáhá, co škodí) srozumitelně, bez žargonu; pojmy mají tooltip „Co to znamená?“.
- AK3: Odhad realistické výše jako rozpětí a doporučené typy úvěru (provozní, investiční, kontokorent, se zárukou NRB…).
- AK4: Seznam „Co zlepšit / co chybí“ seřazený podle dopadu.
- AK5: Výrazné upozornění: skóre a odhad nejsou příslib úvěru.
- AK6: Výpočet je čistě deterministický (verzovaná pravidla); AI píše jen vysvětlující text.

**D2. Balíček podkladů**
Jako majitel firmy chci stáhnout přehledný balíček pro banku.
- AK1: PDF shrnutí (firma, finanční ukazatele se zdroji, účel, požadavek) + seznam přiložených dokumentů.
- AK2: Balíček je verzovaný; nový se vygeneruje po změně dat.
- AK3: Stažení přes krátkodobou podepsanou URL.

### Epika E – Předání a sledování

**E1. „Chci nabídky“**
Jako majitel firmy chci jedním tlačítkem předat případ poradci.
- AK1: Před předáním souhlas se sdílením dat s poradcem / finanční skupinou (verzovaný).
- AK2: Uživatel vidí, kdo je jeho poradce a kdy se ozve. [DOPLNIT – SLA]
- AK3: Případ s příznakem „Možný spotřebitelský účel“ se předá poradci k posouzení, nepokračuje automaticky.

**E2. Sledování stavu**
Jako majitel firmy chci vidět, v jakém stavu je můj úvěr.
- AK1: Časová osa stavů (předáno → v kontrole → podáno → schváleno/zamítnuto → načerpáno).
- AK2: Při požadavku poradce na doplnění dostane firma notifikaci (e-mail + v aplikaci) s konkrétním úkolem.

### Epika F – Poradce

**F1. Fronta případů**
Jako poradce chci seznam přiřazených případů seřazený podle priority, abych věděl, čím začít.
- AK1: Filtry podle stavu, skóre, kompletnosti, data předání; vidím jen přiřazené případy (RLS).
- AK2: Zvýraznění případů s příznakem spotřebitelského účelu a případů čekajících na mě.

**F2. Detail a kontrola případu**
- AK1: Na jedné obrazovce: údaje firmy, skóre s rozpisem, hodnoty se zdroji, dokumenty, checklist, doporučené banky z matice.
- AK2: Poradce může hodnoty potvrdit/opravit, požádat firmu o doplnění, psát interní poznámky a poznámky viditelné firmě.
- AK3: Každé zobrazení a změna se zapíše do audit logu.

**F3. Změna stavu případu**
- AK1: Povolené přechody stavů dle stavového diagramu (`user-flows.md`); nepovolený přechod je odmítnut serverem.
- AK2: Ke stavu „zamítnuto“ je povinný důvod; ke stavu „schváleno“ / „načerpáno“ banka, produkt a částka.

### Epika G – Admin a GDPR

**G1. Matice bank** – admin spravuje pravidla bank (verze, platnost od/do, koncept/publikováno).
**G2. Texty a souhlasy** – admin publikuje nové verze textů souhlasů; staré verze zůstávají nezměněné.
**G3. Export a výmaz** – firma si může stáhnout svá data (JSON + dokumenty) a požádat o výmaz; výmaz respektuje zákonné lhůty uchování. [DOPLNIT – lhůty uchování]

## 6. Metriky úspěchu

### Hlavní trychtýř

| Krok | Definice události | Cíl (hypotéza) |
|---|---|---|
| 1. Kalkulačka | dokončený výpočet (`calculator_completed`) | – (základ) |
| 2. Registrace | ověřený e-mail (`signup_verified`) / kalkulačka | [DOPLNIT, návrh 15 %] |
| 3. Kompletní podklady | všechny povinné položky checklistu ve stavu „zkontrolováno“ / registrace | [DOPLNIT, návrh 40 %] |
| 4. Předáno poradci | klik „Chci nabídky“ + souhlas / kompletní podklady | [DOPLNIT, návrh 60 %] |
| 5. Schváleno | stav „schváleno“ / předáno poradci | [DOPLNIT, návrh 35 %] |
| (6. Načerpáno) | stav „načerpáno“ / schváleno | [DOPLNIT] |

Analytika je cookieless (Plausible) a neobsahuje osobní údaje; kroky 3–6 se měří z databáze (agregovaně).

### Doplňkové metriky
- **Čas do výsledku** (registrace → první analýza), medián.
- **Přesnost vytěžení:** podíl hodnot, které uživatel nebo poradce opravil.
- **Čas poradce na případ** (převzetí → podáno).
- **Míra požadavků na doplnění** na případ.
- **Výkon:** LCP < 2,5 s, INP < 200 ms, CLS < 0,1 (75. percentil, mobil).
- **Spokojenost:** krátké hodnocení po výsledku a po uzavření případu.

## 7. Předpoklady a závislosti
- Dostupnost veřejných registrů (ARES, ISIR, registr DPH) – [DOPLNIT ověření podmínek užití a limitů].
- Matice bank dodá finanční skupina – [DOPLNIT].
- Právní texty (souhlasy, podmínky, informace o zpracování) dodá právník – [DOPLNIT].
- Design systém `/docs/design-system.md` zatím neexistuje – [DOPLNIT].
