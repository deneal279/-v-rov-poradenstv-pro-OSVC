# Aplikace poradce (fáze 10)

Cíl: poradce zvládne 30 případů bez Excelu a bez chaosu.

## Přehled případů (`/poradce`)

- **Kanban**: Nový (předáno, k posouzení) → Kontrola (kontrola, doplnění) → Podáno v bance → Schváleno / Zamítnuto → Načerpáno. Uzavřené jsou ve filtru.
- **Tabulka** se řazením (stejná data), na mobilu karty.
- **Filtry a hledání**: firma nebo IČO (bez diakritiky, i s mezerami), fáze, účel, „Po lhůtě“.
- **Zvýraznění**: případ čeká ve stavu déle než lhůta (`SLA_DAYS` v `src/lib/advisor/board.ts`: Nový 2 dny, Kontrola 5, Doplnění 7, Podáno 14 – **[DOPLNIT s garantem]**), úkol po termínu, příznak spotřebitelského účelu. Řazení: nejdřív co vyžaduje pozornost.
- **Upozornění**: nový přiřazený případ, klient doplnil dokument, blíží se termín úkolu (v aplikaci + e-mail).
- **Klávesové zkratky**: `/` hledat, `v` kanban/tabulka, `o` jen po lhůtě, `d` tmavý režim, `?` nápověda; v detailu `n` poznámka, `u` úkol, `b` zpět.
- **Tmavý režim** (volitelný, pamatuje si ho prohlížeč) – jen v části pro poradce.

## Detail případu (`/poradce/pripad/[id]`)

Vše na jedné stránce s navigací po sekcích: profil firmy z registrů a kontakt na klienta, čísla se zdrojem (dokument, strana, citace, kdo potvrdil/opravil), dokumenty s náhledem a stažením, balíčky, analýza (skóre, rozpětí, ukazatele), **návrh poskytovatelů** podle matice (vhodný / spíše ne, proč, chybějící dokumenty – jen návrh), evidence obchodu, historie stavů s důvody, rozhodnutí o účelu, audit přístupů, úkoly s termínem a interní poznámky (klient je nevidí).

**Rychlé akce** = povolené přechody stavu (`ADVISOR_TRANSITIONS`, zrcadlo databázového automatu, který rozhoduje). Důvod je povinný u doplnění, zamítnutí a uzavření; klient dostane e-mail a vidí důvod na stránce stavu.

**Možný spotřebitelský účel**: případ ve stavu `k_posouzeni` má nahoře povinné rozhodnutí (podnikatelský → klient pokračuje; spotřebitelský → uzavřít) se zdůvodněním aspoň 10 znaků. Rozhodnutí je append-only a v auditu.

## Matice poskytovatelů (`/admin/banky`)

Pro každého poskytovatele: typ, produkty, účely, min./max. částka, max. splatnost, min. historie, min. skóre, OSVČ ano/ne, požadované dokumenty, poznámky, aktivní. Párování: `src/lib/advisor/providers.ts` (testy). **Obsah je smyšlený – [DOPLNIT s garantem].** Aplikace nikdy nedoporučuje banku klientovi – návrh vidí jen poradce.

## Evidence obchodu

Poskytovatel, produkt, částka, splatnost, datum čerpání, provize a poznámka. Jen záznam – **pravidla provizí [DOPLNIT]**.

## Týmy a více poradců (příprava)

Tabulky `advisor_teams`, `advisor_team_members` (role člen / vedoucí), `cases.team_id`. Vedoucí týmu s 2FA vidí a spravuje případy svého týmu (RLS: `private.is_case_team_lead`, rozšířené `can_access_case` a `is_case_advisor`). UI pro správu týmů zatím není – přiřazení případu poradci dělá admin.

## Bezpečnost a audit

- RLS na všech nových tabulkách; poznámky, úkoly a obchod vidí jen přiřazený poradce (nebo vedoucí týmu) a admin – firma ne; matici vidí jen poradci a admin s 2FA, mění jen admin. Testy v `supabase/tests/rls.test.ts`.
- Audit: každé zobrazení detailu (`case.view`), náhled a stažení dokumentu a balíčku, změny poznámek, úkolů, obchodu, matice, rozhodnutí o účelu, změny stavů.

## Otevřené body

- **[DOPLNIT s garantem]** lhůty pro zvýraznění, obsah matice poskytovatelů, pravidla provizí, pravidla přiřazování a týmy.
- Přetahování karet v kanbanu (drag & drop) záměrně není – stav se mění rychlou akcí v detailu (přístupnější, s důvodem a e-mailem klientovi).
