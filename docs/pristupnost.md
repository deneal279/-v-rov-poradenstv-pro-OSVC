# Přístupnost (WCAG 2.2 AA) – jak testujeme

## Automaticky (každá změna v CI)
- `tests/e2e/pristupnost.spec.ts` – axe (WCAG 2.0/2.1/2.2 A+AA) na všech stránkách: veřejný web včetně 404,
  přihlášení a registrace, celý průvodce firmy, aplikace poradce (kanban, tabulka, detail) a všechny stránky
  administrace; na mobilu i desktopu. Navíc kontrola, že stránka má právě jedno viditelné `main`, právě jeden
  nadpis H1 a nepřetéká do strany (vodorovné posouvání na mobilu).
- Klávesnice (desktop): odkaz „Přeskočit na obsah“ je první zastávka tabulátoru, registrace jde vyplnit a
  odeslat jen klávesnicí, fokus je vždy viditelný, dialog klávesových zkratek a otevření karty v kanbanu Enterem.
- Struktura pro čtečky: orientační body (banner, navigace, main, contentinfo), hierarchie nadpisů a snímek
  stromu přístupnosti hlavních obrazovek.
- Lighthouse CI: kategorie přístupnost ≥ 0,95 na veřejných stránkách.

## Ručně (před vydáním, výsledky zapsat do tabulky)
Automatické testy nenahradí skutečnou čtečku. **Zatím jsme je se skutečnou čtečkou neprošli** – [DOPLNIT].

| Obrazovka | NVDA + Firefox (Windows) | VoiceOver + Safari (iOS) | TalkBack + Chrome (Android) |
|---|---|---|---|
| Kalkulačka a výsledek | | | |
| Registrace a přihlášení (vč. 2FA) | | | |
| IČO a potvrzení firmy | | | |
| Nahrání a potvrzení hodnot | | | |
| Výsledek připravenosti | | | |
| Balíček a předání poradci | | | |
| Stav případu (firma) | | | |
| Kanban poradce | | | |

Postup u každé obrazovky:
1. Projít jen tabulátorem: pořadí dává smysl, nic se nedá „ztratit“, fokus je vidět, Esc zavírá dialogy.
2. Čtečkou přečíst stránku od začátku: název stránky, nadpis H1, krok „X z Y“, popisky polí.
3. Vyvolat chybu ve formuláři: čtečka chybu ohlásí a fokus přejde na první chybné pole.
4. Ověřit ohlášení změn (výsledek kalkulačky, nahrání dokumentu, uložení) přes živé oblasti.
5. Zvětšení textu na 200 % a orientace na šířku na mobilu: nic se neusekne.
