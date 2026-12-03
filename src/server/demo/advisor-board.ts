import "server-only";
import type { Sql } from "../db/types";
import { DEMO_IDS } from "./accounts";

/**
 * SMYŠLENÁ matice poskytovatelů – žádné skutečné banky, smyšlené sazby i zkušenosti.
 * [DOPLNIT s garantem] skutečné poskytovatele, zdroj sazeb a souhlas se zveřejněním.
 */
const PROVIDERS = [
  {
    name: "Ukázková banka A",
    kind: "banka",
    products: ["investicni_uver", "provozni_uver", "kontokorent"],
    purposes: ["provoz", "stroje", "nemovitost", "refinancovani", "jine"],
    min: 300_000,
    max: 30_000_000,
    term: 120,
    hist: 24,
    score: 60,
    osvc: true,
    docs: ["danove_priznani", "vysledovka", "rozvaha", "vypis_z_uctu"],
    notes: "Ukázka: preferuje firmy s historií 2+ roky.",
    rate: [6.4, 8.9],
    days: 15,
    summary:
      "Ukázka: velká univerzální banka. Nejnižší sazby pro stabilní firmy s historií, schvalování je důkladné a chce kompletní účetnictví.",
    pros: [
      "Nízké sazby pro zavedené firmy",
      "Široká nabídka včetně kontokorentu",
      "Dlouhá splatnost u nemovitostí",
    ],
    cons: ["Chce aspoň 2 roky historie", "Delší schvalování"],
  },
  {
    name: "Ukázková banka B",
    kind: "banka",
    products: ["investicni_uver", "provozni_uver", "zaruka_nrb"],
    purposes: ["provoz", "stroje", "vozidla", "jine"],
    min: 100_000,
    max: 5_000_000,
    term: 84,
    hist: 12,
    score: 45,
    osvc: true,
    docs: ["danove_priznani", "vypis_z_uctu"],
    notes: "Ukázka: spolupracuje se zárukami NRB.",
    rate: [7.2, 10.5],
    days: 7,
    summary:
      "Ukázka: banka zaměřená na malé firmy a živnostníky. Rychlé vyřízení menších úvěrů, umí úvěry se státní zárukou.",
    pros: ["Rychlé vyřízení", "Přívětivá k OSVČ", "Úvěry se zárukou NRB"],
    cons: ["Strop 5 mil. Kč", "Vyšší sazby než velké banky"],
  },
  {
    name: "Ukázková banka C",
    kind: "banka",
    products: ["investicni_uver"],
    purposes: ["nemovitost", "stroje"],
    min: 2_000_000,
    max: 50_000_000,
    term: 240,
    hist: 36,
    score: 70,
    osvc: false,
    docs: ["danove_priznani", "vysledovka", "rozvaha", "prehled_uveru"],
    notes: "Ukázka: větší investice, přísnější.",
    rate: [5.9, 7.8],
    days: 25,
    summary:
      "Ukázka: banka pro větší investice do nemovitostí a technologií. Výborné sazby, ale přísné podmínky a jen pro obchodní společnosti.",
    pros: ["Nejnižší sazby u velkých investic", "Splatnost až 20 let"],
    cons: ["Jen s.r.o. a a.s.", "Aspoň 3 roky historie", "Od 2 mil. Kč"],
  },
  {
    name: "Ukázkový leasing",
    kind: "leasing",
    products: ["leasing"],
    purposes: ["stroje", "vozidla"],
    min: 50_000,
    max: 10_000_000,
    term: 72,
    hist: 6,
    score: 35,
    osvc: true,
    docs: ["nabidka_faktura", "vypis_z_uctu"],
    notes: "Ukázka: financuje i začínající firmy.",
    rate: [7.9, 12.9],
    days: 3,
    summary:
      "Ukázka: leasing strojů a vozidel. Předmět sám slouží jako zajištění, proto stačí kratší historie a méně dokladů.",
    pros: ["I pro začínající firmy", "Vyřízení do pár dnů", "Minimum dokladů"],
    cons: ["Jen stroje a vozidla", "Dražší než bankovní úvěr"],
  },
  {
    name: "Ukázkový faktoring",
    kind: "faktoring",
    products: ["faktoring"],
    purposes: ["provoz"],
    min: 500_000,
    max: 20_000_000,
    term: 12,
    hist: 12,
    score: 50,
    osvc: false,
    docs: ["vysledovka", "rozvaha"],
    notes: "Ukázka: jen firmy s fakturací firmám.",
    rate: [8.5, 14],
    days: 5,
    summary:
      "Ukázka: proplatí vystavené faktury dřív, než je odběratel zaplatí. Hodí se firmám s dlouhými splatnostmi faktur.",
    pros: ["Peníze hned po vystavení faktury", "Roste s obratem"],
    cons: ["Jen fakturace firmám", "Poplatky z každé faktury"],
  },
];

type DemoCase = {
  name: string;
  ico: string;
  status: string;
  daysInStatus: number;
  purpose: string;
  amount: number;
  flag?: string;
  tasks?: Array<[string, number]>;
  note?: string;
  deal?: boolean;
};

/** Smyšlené případy poradkyně Lucie – aby přehled ukazoval všechny fáze. */
const CASES: DemoCase[] = [
  {
    name: "Truhlářství Dub s.r.o.",
    ico: "28765432",
    status: "predano",
    daysInStatus: 0,
    purpose: "stroje",
    amount: 850_000,
  },
  {
    name: "Kavárna U Mostu s.r.o.",
    ico: "29123456",
    status: "predano",
    daysInStatus: 4,
    purpose: "provoz",
    amount: 300_000,
    note: "Klientka preferuje schůzku po 16. hodině.",
  },
  {
    name: "Ondřej Vlček",
    ico: "07654321",
    status: "k_posouzeni",
    daysInStatus: 1,
    purpose: "jine",
    amount: 250_000,
    flag: "auto pro rodinu",
  },
  {
    name: "Elektro Novotný s.r.o.",
    ico: "26543210",
    status: "v_kontrole",
    daysInStatus: 3,
    purpose: "vozidla",
    amount: 1_200_000,
    tasks: [
      ["Vyžádat potvrzení o bezdlužnosti", 1],
      ["Ověřit leasingové smlouvy", 4],
    ],
  },
  {
    name: "Stavby Horák a.s.",
    ico: "25432109",
    status: "doplneni",
    daysInStatus: 9,
    purpose: "provoz",
    amount: 4_000_000,
    tasks: [["Připomenout klientovi rozvahu 2025", -2]],
  },
  {
    name: "Zahradnictví Lípa s.r.o.",
    ico: "27321098",
    status: "podano",
    daysInStatus: 6,
    purpose: "provoz",
    amount: 600_000,
  },
  {
    name: "Autoservis Rychlý s.r.o.",
    ico: "24210987",
    status: "podano",
    daysInStatus: 18,
    purpose: "stroje",
    amount: 2_200_000,
    note: "Banka A slíbila odpověď do konce měsíce.",
  },
  {
    name: "Pekárna Kvásek s.r.o.",
    ico: "23109876",
    status: "schvaleno",
    daysInStatus: 2,
    purpose: "stroje",
    amount: 1_500_000,
  },
  {
    name: "IT Studio Bit s.r.o.",
    ico: "22098765",
    status: "zamitnuto",
    daysInStatus: 5,
    purpose: "provoz",
    amount: 900_000,
  },
  {
    name: "Kovovýroba Šroub s.r.o.",
    ico: "21987654",
    status: "nacerpano",
    daysInStatus: 12,
    purpose: "stroje",
    amount: 3_100_000,
    deal: true,
  },
];

const PATH: Record<string, string[]> = {
  predano: ["vysledek", "predano"],
  k_posouzeni: ["k_posouzeni"],
  v_kontrole: ["vysledek", "predano", "v_kontrole"],
  doplneni: ["vysledek", "predano", "v_kontrole", "doplneni"],
  podano: ["vysledek", "predano", "v_kontrole", "podano"],
  schvaleno: ["vysledek", "predano", "v_kontrole", "podano", "schvaleno"],
  zamitnuto: ["vysledek", "predano", "v_kontrole", "podano", "zamitnuto"],
  nacerpano: ["vysledek", "predano", "v_kontrole", "podano", "schvaleno", "nacerpano"],
};

export async function seedAdvisorBoard(sql: Sql) {
  const providerIds: string[] = [];
  for (const p of PROVIDERS) {
    const [row] = await sql.query<{ id: string }>(
      `insert into public.bank_providers (name, kind, products, purposes, min_amount, max_amount, max_term_months, min_history_months, min_score, allows_osvc, required_docs, notes,
         public_visible, rate_from, rate_to, rates_updated_on, processing_days, public_summary, pros, cons)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, true, $13, $14, current_date - 3, $15, $16, $17, $18) returning id`,
      [
        p.name,
        p.kind,
        p.products,
        p.purposes,
        p.min,
        p.max,
        p.term,
        p.hist,
        p.score,
        p.osvc,
        p.docs,
        p.notes,
        p.rate[0],
        p.rate[1],
        p.days,
        p.summary,
        p.pros,
        p.cons,
      ],
    );
    providerIds.push(row.id);
  }

  // Smyšlená historie se zpětnými daty: triggery (automatický záznam stavu, notifikace) při seedu vypneme.
  await sql.query("set local session_replication_role = replica");
  for (const c of CASES) {
    const [org] = await sql.query<{ id: string }>(
      "insert into public.organizations (type, name) values ('client', $1) returning id",
      [c.name],
    );
    const natural = !c.name.includes("s.r.o.") && !c.name.includes("a.s.");
    const [company] = await sql.query<{ id: string }>(
      `insert into public.companies (organization_id, ico, name, legal_form, is_natural_person, address, founded_on, source, registry_checked_at, authority_confirmed_at, registry_flags)
       values ($1, $2, $3, $4, $5, '{"text":"Ukázková 1, 602 00 Brno"}', '2016-05-01', 'demo', now(), now(), '{"insolvence":false,"nespolehlivy_platce_dph":false}') returning id`,
      [
        org.id,
        c.ico,
        c.name,
        natural
          ? "Fyzická osoba podnikající"
          : c.name.endsWith("a.s.")
            ? "Akciová společnost"
            : "Společnost s ručením omezeným",
        natural,
      ],
    );
    const [kase] = await sql.query<{ id: string }>(
      `insert into public.cases (company_id, organization_id, status, purpose_category, purpose_description, requested_amount, assigned_advisor_id, advisory_org_id,
         consumer_purpose_flag, consumer_purpose_reason, handed_over_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, now() - make_interval(days => $11))
       returning id`,
      [
        company.id,
        org.id,
        PATH[c.status][0],
        c.purpose,
        c.flag
          ? "Chci si koupit auto pro rodinu a občas ho použít na zakázky."
          : "Rozšíření podnikání (ukázka).",
        c.amount,
        DEMO_IDS.lucie,
        DEMO_IDS.advisoryOrg,
        !!c.flag,
        c.flag ?? null,
        c.daysInStatus + 3,
      ],
    );
    // Případ vzniká v prvním stavu cesty (ten zapíše do historie trigger), další kroky doplníme ručně.
    const steps = PATH[c.status];
    for (const [i, to] of steps.entries()) {
      if (i === 0) continue;
      const daysAgo = c.daysInStatus + (steps.length - 1 - i) * 3;
      await sql.query(
        `insert into public.case_status_history (case_id, from_status, to_status, changed_by, reason, created_at)
         values ($1, $2, $3, $4, $5, now() - make_interval(days => $6) - interval '2 hours')`,
        [
          kase.id,
          i ? steps[i - 1] : "sber_podkladu",
          to,
          ["v_kontrole", "podano", "schvaleno", "zamitnuto", "doplneni", "nacerpano"].includes(to)
            ? DEMO_IDS.lucie
            : null,
          to === "doplneni"
            ? "Chybí rozvaha za rok 2025."
            : to === "zamitnuto"
              ? "Banka: krátká historie zisku."
              : null,
          daysAgo,
        ],
      );
    }
    await sql.query("update public.cases set status = $2 where id = $1", [kase.id, c.status]);
    for (const [title, inDays] of c.tasks ?? [])
      await sql.query(
        "insert into public.case_tasks (case_id, title, due_on, assignee_id, created_by) values ($1, $2, current_date + $3::int, $4, $4)",
        [kase.id, title, inDays, DEMO_IDS.lucie],
      );
    if (c.note)
      await sql.query(
        "insert into public.advisor_notes (case_id, author_id, body) values ($1, $2, $3)",
        [kase.id, DEMO_IDS.lucie, c.note],
      );
    if (c.deal)
      await sql.query(
        "insert into public.deals (case_id, provider_id, product, amount, term_months, drawn_on, commission_amount, updated_by) values ($1, $2, 'investicni_uver', $3, 60, current_date - 10, 31000, $4)",
        [kase.id, providerIds[0], c.amount, DEMO_IDS.lucie],
      );
  }
  await sql.query("set local session_replication_role = origin");
  // Demo notifikace se při seedování neposílají e-mailem.
  await sql.query(
    "update public.notifications set email_status = 'neposilat', read_at = now() where email_status = 'ceka'",
  );
}
