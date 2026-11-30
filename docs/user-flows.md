# Uživatelské toky

> Každá obrazovka = jeden cíl = jedno hlavní tlačítko. U každého kroku: **cíl**, **hlavní akce**, **možné chyby** (a jak je řešíme).
> Na všech krocích firmy je vidět „Krok X z Y“ a co se stane dál.

---

## 1. Cesta firmy

```mermaid
flowchart TD
    A["Veřejná stránka / SEO"] --> B["Kalkulačka úvěru<br/>(bez registrace)"]
    B -->|"Zjistit přesně – zdarma"| C["Registrace<br/>(e-mail + souhlas)"]
    B -->|"Osobní účel"| B2["Vysvětlení: jen podnikatelské úvěry"]
    C --> C1["Ověření e-mailu (magic link)"]
    C1 --> D["Krok 1/5: IČO"]
    D --> D1{"Údaje z ARES OK?"}
    D1 -->|"ano"| D2["Potvrzení údajů + kontroly registrů"]
    D1 -->|"výpadek / nenalezeno"| D3["Ruční vyplnění"]
    D3 --> D2
    D2 --> E["Krok 2/5: Účel a požadavek"]
    E --> E1{"Možný spotřebitelský účel?"}
    E1 -->|"ano"| X["Příznak 'Možný spotřebitelský účel'<br/>→ předání poradci k posouzení"]
    E1 -->|"ne"| F["Krok 3/5: Dokumenty (checklist)"]
    F --> F1["Vytěžení na pozadí"]
    F1 --> F2["Kontrola vytěžených hodnot"]
    F2 --> G["Krok 4/5: Výsledek<br/>skóre, rozpětí, typy úvěru, co chybí"]
    G -->|"Doplnit podklady"| F
    G --> H["Krok 5/5: Balíček podkladů (PDF)"]
    H --> I["Chci nabídky<br/>(souhlas se sdílením)"]
    I --> J["Sledování stavu"]
    X --> J
    J -->|"Poradce žádá doplnění"| F
```

### Krok 0 – Kalkulačka (`/kalkulacka-uveru`)
- **Cíl:** za 1 minutu dát orientační odpověď a motivovat k registraci.
- **Hlavní akce:** „Zjistit přesně – zdarma“.
- **Vstupy:** forma podnikání, roky podnikání, obrat, zisk/příjem, požadovaná částka, účel.
- **Možné chyby:**
  - neplatné/nesmyslné hodnoty (záporný obrat, zisk > obrat) → inline validace Zod s lidským vysvětlením;
  - účel vypadá na osobní spotřebu → informační blok, nepokračovat do výpočtu;
  - výsledek „úvěr teď spíš nereálný“ → říct proč a co zlepšit, nabídnout registraci na „plán zlepšení“.

### Krok R – Registrace (`/registrace`)
- **Cíl:** založit účet s minimem tření.
- **Hlavní akce:** „Poslat přihlašovací odkaz“.
- **Možné chyby:** neplatný e-mail; e-mail nedorazil → „Poslat znovu“ (rate limit) + tip na spam; odkaz vypršel → nový odkaz; existující účet → přihlášení stejným tokem.

### Krok 1 – IČO (`/firma/pruvodce/ico`)
- **Cíl:** identifikovat firmu a načíst data z registrů.
- **Hlavní akce:** „Načíst údaje“ → „Potvrdit a pokračovat“.
- **Možné chyby:**
  - neplatné IČO (kontrolní součet) → okamžitá hláška;
  - IČO nenalezeno / ARES nedostupný → ruční vyplnění, data označena „zadáno ručně“;
  - firma v insolvenci / nespolehlivý plátce → upozornění, případ pokračuje, ale výsledek to zohlední a poradce to uvidí;
  - IČO už má jiný účet → nepovolit duplicitu automaticky, nabídnout žádost o přístup [DOPLNIT – proces];
  - uživatel není ve statutárním orgánu → [DOPLNIT – jak ověřit oprávnění jednat].

### Krok 2 – Účel a požadavek (`/firma/pruvodce/ucel`)
- **Cíl:** zjistit, na co a kolik peněz firma potřebuje.
- **Hlavní akce:** „Pokračovat k podkladům“.
- **Možné chyby:** částka mimo rozumné meze vůči obratu → upozornění, ne blokace; účel „jiné“ s popisem, který vypadá spotřebitelsky → příznak „Možný spotřebitelský účel“, automatické pokračování se zastaví, firma dostane vysvětlení a případ jde poradci.

### Krok 3 – Dokumenty (`/firma/pruvodce/dokumenty`)
- **Cíl:** získat všechny povinné podklady.
- **Hlavní akce:** „Nahrát dokument“ (u položky checklistu); po kompletaci „Zobrazit výsledek“.
- **Možné chyby:**
  - nepodporovaný formát / moc velký soubor → hláška před nahráním;
  - přerušené nahrávání (mobilní data) → možnost obnovit;
  - nečitelný dokument (rozmazaná fotka) → stav „Nepodařilo se přečíst“, tip, jak vyfotit, nebo ruční zadání;
  - dokument jiného typu, než položka čeká → nabídnout přeřazení;
  - dokument jiné firmy (jiné IČO v dokumentu) → upozornění;
  - vytěžení selže / AI nedostupná → úloha se opakuje, pak „ruční zadání“, nikdy tichý pád.

### Krok 3b – Kontrola hodnot (`/firma/pruvodce/hodnoty`)
- **Cíl:** potvrdit čísla, ze kterých se počítá.
- **Hlavní akce:** „Vše sedí, spočítat výsledek“.
- **Možné chyby:** rozpor mezi dokumenty (např. tržby v přiznání ≠ ve výkazech) → zvýraznit oba zdroje a nechat vybrat; chybějící období → odkaz na checklist.

### Krok 4 – Výsledek (`/firma/vysledek`)
- **Cíl:** jasná odpověď: skóre, realistické rozpětí, typ úvěru, co chybí/zlepšit.
- **Hlavní akce:** „Připravit balíček pro banku“ (nebo „Doplnit podklady“, pokud chybí povinné).
- **Možné chyby:** výpočet nelze dokončit kvůli chybějícím datům → ukázat, co chybí; nízké skóre → empatický text + plán zlepšení, ne slepá ulička.

### Krok 5 – Balíček (`/firma/balicek`)
- **Cíl:** vygenerovat a zkontrolovat PDF balíček.
- **Hlavní akce:** „Chci nabídky od bank“ (sekundárně „Stáhnout PDF“).
- **Možné chyby:** generování trvá → stav „Připravujeme…“ (úloha na pozadí); generování selže → opakovat, pak chyba s kontaktem; data se od posledního balíčku změnila → nabídnout novou verzi.

### Krok 6 – Chci nabídky (`/firma/nabidky`)
- **Cíl:** předat případ poradci se souhlasem se sdílením.
- **Hlavní akce:** „Souhlasím a předat poradci“.
- **Možné chyby:** není volný poradce → případ ve frontě, uvést realistický čas; souhlas odmítnut → případ zůstane u firmy, balíček lze stáhnout.

### Krok 7 – Sledování stavu (`/firma/stav`)
- **Cíl:** průhlednost, co se děje.
- **Hlavní akce:** podle stavu (např. „Doplnit požadovaný dokument“), jinak žádná.
- **Možné chyby:** dlouho bez změny → zobrazit, kdy se poradce ozve, a kontakt.

---

## 2. Cesta poradce

```mermaid
flowchart TD
    N["Nový případ ve frontě<br/>(notifikace)"] --> K["Převzetí a kontrola"]
    K --> K1{"Spotřebitelský účel?"}
    K1 -->|"ano"| Z0["Uzavřít: mimo rozsah<br/>(důvod povinný)"]
    K1 -->|"ne / vyjasněno"| K2{"Podklady kompletní a správné?"}
    K2 -->|"ne"| D["Požádat o doplnění"]
    D -->|"firma doplní"| K
    K2 -->|"ano"| P["Výběr banky/bank z matice<br/>a podání"]
    P --> S["Podáno"]
    S --> A{"Rozhodnutí banky"}
    A -->|"schváleno"| AP["Schváleno<br/>(banka, produkt, částka)"]
    A -->|"zamítnuto"| ZA["Zamítnuto<br/>(důvod povinný)"]
    ZA -->|"zkusit jinou banku"| P
    AP --> C["Načerpáno"]
    C --> U["Uzavřeno"]
```

### P1 – Nový případ (`/poradce/pripady`)
- **Cíl:** poznat, čím začít.
- **Hlavní akce:** „Otevřít případ“ (nejvyšší priorita nahoře).
- **Možné chyby:** prázdná fronta → prázdný stav s vysvětlením; případ přiřazen jinému poradci mezitím → hláška a obnovení seznamu.

### P2 – Kontrola (`/poradce/pripady/[id]`)
- **Cíl:** ověřit data a rozhodnout o dalším kroku.
- **Hlavní akce:** „Připraveno k podání“ (nebo „Požádat o doplnění“).
- **Možné chyby:** rozporné hodnoty → poradce potvrdí/opraví (logováno); chybějící dokument → požadavek na doplnění s konkrétním textem; spotřebitelský účel potvrzen → uzavřít s důvodem.

### P3 – Podáno (`/poradce/pripady/[id]/podani`)
- **Cíl:** zaznamenat, kam a co bylo podáno.
- **Hlavní akce:** „Označit jako podáno“.
- **Vstupy:** banka, produkt, požadovaná částka, datum.
- **Možné chyby:** banka není v matici → admin musí doplnit; nepovolený přechod stavu → odmítnut serverem.

### P4 – Schváleno / zamítnuto
- **Cíl:** zaznamenat rozhodnutí banky.
- **Hlavní akce:** „Uložit rozhodnutí“.
- **Možné chyby:** chybí povinný důvod (zamítnuto) nebo částka (schváleno) → validace.

### P5 – Načerpáno
- **Cíl:** uzavřít úspěšný případ.
- **Hlavní akce:** „Označit jako načerpáno“.
- **Možné chyby:** načerpaná částka > schválená → upozornění.

---

## 3. Stavový diagram případu (`cases.status`)

```mermaid
stateDiagram-v2
    [*] --> koncept
    koncept --> sber_podkladu: IČO potvrzeno
    sber_podkladu --> vysledek: analýza spočítána
    vysledek --> sber_podkladu: doplnění dat
    vysledek --> predano: Chci nabídky + souhlas
    sber_podkladu --> k_posouzeni: možný spotřebitelský účel
    k_posouzeni --> sber_podkladu: poradce: podnikatelský účel
    k_posouzeni --> uzavreno: poradce: mimo rozsah
    predano --> v_kontrole: poradce převzal
    v_kontrole --> doplneni: žádost o doplnění
    doplneni --> v_kontrole: firma doplnila
    v_kontrole --> podano
    podano --> schvaleno
    podano --> zamitnuto
    zamitnuto --> podano: jiná banka
    zamitnuto --> uzavreno
    schvaleno --> nacerpano
    nacerpano --> uzavreno
    v_kontrole --> uzavreno: firma odstoupila
    uzavreno --> [*]
```

Přechody hlídá serverová funkce (Server Action + DB funkce `transition_case_status`); každá změna se zapíše do `case_status_history` a `audit_log`. Firma smí provést jen přechody `koncept → sber_podkladu → vysledek → predano` a `doplneni → v_kontrole` (doplněním).
