import "server-only";
import { Document, Page, Rect, Svg, Line, Text, View, StyleSheet, G } from "@react-pdf/renderer";
import { METRIC_INFO, metricDisplay, termLabel } from "@/lib/analysis";
import { ESG_QUESTIONS, ESG_SECTIONS, answerLabel } from "@/lib/esg/questions";
import { docTypeLabels, type DocType } from "@/lib/documents/types";
import { formatCzk, formatDate, formatDecimal, formatPercent } from "@/lib/format";
import type { PackageData, PageMap, SectionKey } from "./types";

const C = {
  primary: "#0b5c5c",
  primaryDark: "#0a3c3d",
  primarySoft: "#eef8f7",
  primaryLine: "#d3eeeb",
  accent: "#1e8784",
  text: "#161c20",
  muted: "#69767b",
  body: "#3c464b",
  line: "#dce2e3",
  zebra: "#f5f7f7",
  warnBg: "#fdf5e6",
  warn: "#8a4b06",
};

const s = StyleSheet.create({
  page: {
    fontFamily: "Manrope",
    fontSize: 10,
    color: C.body,
    paddingTop: 54,
    paddingBottom: 60,
    paddingHorizontal: 50,
    lineHeight: 1.45,
  },
  h1: { fontSize: 20, fontWeight: 700, color: C.text, marginBottom: 12, lineHeight: 1.25 },
  h2: { fontSize: 15, fontWeight: 700, color: C.text, marginBottom: 10, lineHeight: 1.25 },
  h3: { fontSize: 11, fontWeight: 700, color: C.text, marginTop: 12, marginBottom: 6 },
  eyebrow: {
    fontSize: 8,
    fontWeight: 600,
    color: C.accent,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    marginBottom: 4,
  },
  p: { marginBottom: 6 },
  muted: { color: C.muted, fontSize: 8.5 },
  row: { flexDirection: "row" },
  th: { fontSize: 8, fontWeight: 600, color: C.muted, paddingVertical: 4, paddingHorizontal: 4 },
  td: { fontSize: 9, paddingVertical: 4, paddingHorizontal: 4 },
  tr: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: C.line },
  card: { borderWidth: 0.75, borderColor: C.line, borderRadius: 6, padding: 10 },
  note: {
    backgroundColor: C.warnBg,
    color: C.warn,
    borderRadius: 6,
    padding: 8,
    fontSize: 8.5,
    marginTop: 10,
  },
  header: {
    position: "absolute",
    top: 24,
    left: 50,
    right: 50,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7.5,
    color: C.muted,
  },
});

const czk = (n: number | null | undefined) =>
  n === null || n === undefined ? "—" : formatCzk(Math.round(n));

/** Zaznamená číslo strany, kde sekce začíná (1. průchod) – pro obsah. */
function Marker({ k, map }: { k: SectionKey; map: PageMap }) {
  return (
    <Text
      style={{ fontSize: 1, color: "#ffffff" }}
      render={({ pageNumber }) => {
        // PDF se vykresluje jednorázově na serveru; sběr čísel stran pro obsah je záměrný.
        // eslint-disable-next-line react-hooks/immutability
        map[k] = pageNumber;
        return " ";
      }}
    />
  );
}

function Header({ data }: { data: PackageData }) {
  return (
    <View style={s.header} fixed>
      <Text>{data.company.name}</Text>
      <Text>Podklady k žádosti o podnikatelský úvěr · verze {data.version}</Text>
    </View>
  );
}

function Table({
  head,
  rows,
  widths,
  align,
}: {
  head: string[];
  rows: Array<Array<string>>;
  widths: number[];
  align?: Array<"left" | "right">;
}) {
  return (
    <View>
      <View style={[s.tr, { borderBottomColor: C.primaryLine, borderBottomWidth: 1 }]}>
        {head.map((h, i) => (
          <Text key={i} style={[s.th, { width: `${widths[i]}%`, textAlign: align?.[i] ?? "left" }]}>
            {h}
          </Text>
        ))}
      </View>
      {rows.map((r, ri) => (
        <View key={ri} style={[s.tr, ri % 2 ? { backgroundColor: C.zebra } : {}]} wrap={false}>
          {r.map((c, i) => (
            <Text
              key={i}
              style={[
                s.td,
                { width: `${widths[i]}%`, textAlign: align?.[i] ?? "left" },
                i === 0 ? { color: C.text } : {},
              ]}
            >
              {c}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

function KeyFigure({ label, value }: { label: string; value: string }) {
  return (
    <View style={[s.card, { flex: 1, marginRight: 6 }]}>
      <Text style={s.muted}>{label}</Text>
      <Text style={{ fontSize: 12, fontWeight: 700, color: C.text, marginTop: 2 }}>{value}</Text>
    </View>
  );
}

function CashflowChart({ years }: { years: NonNullable<PackageData["plan"]>["years"] }) {
  const W = 495;
  const H = 150;
  const max = Math.max(
    ...years.map((y) => Math.max(y.ebitda, y.existingPayments + y.newPayments)),
    1,
  );
  const slot = (W - 30) / years.length;
  const bw = Math.min(26, slot / 3);
  const scale = (v: number) => (Math.max(0, v) / max) * (H - 24);
  return (
    <View style={{ marginTop: 8 }}>
      <Svg width={W} height={H + 16}>
        <Line x1={30} y1={H} x2={W} y2={H} strokeWidth={0.75} stroke={C.line} />
        {years.map((y, i) => {
          const x = 30 + i * slot + slot / 2 - bw - 2;
          const debt = y.existingPayments + y.newPayments;
          return (
            <G key={y.year}>
              <Rect
                x={x}
                y={H - scale(y.ebitda)}
                width={bw}
                height={scale(y.ebitda)}
                fill={C.primaryLine}
              />
              <Rect
                x={x + bw + 4}
                y={H - scale(y.existingPayments)}
                width={bw}
                height={scale(y.existingPayments)}
                fill={C.muted}
              />
              <Rect
                x={x + bw + 4}
                y={H - scale(debt)}
                width={bw}
                height={scale(y.newPayments)}
                fill={C.primary}
              />
              <Text
                x={x + bw}
                y={H + 12}
                style={{ fontSize: 7, fill: C.muted }}
                textAnchor="middle"
              >
                {`${y.year}. rok`}
              </Text>
            </G>
          );
        })}
      </Svg>
      <View style={[s.row, { marginTop: 4, gap: 12 }]}>
        {[
          [C.primaryLine, "Provozní zisk (EBITDA)"],
          [C.muted, "Stávající splátky"],
          [C.primary, "Nový úvěr"],
        ].map(([color, label]) => (
          <View key={label} style={[s.row, { alignItems: "center" }]}>
            <View style={{ width: 8, height: 8, backgroundColor: color, marginRight: 4 }} />
            <Text style={s.muted}>{label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const TOC: Array<[SectionKey, string]> = [
  ["firma", "Shrnutí firmy"],
  ["ucel", "Účel úvěru a využití peněz"],
  ["cashflow", "Plán splácení"],
  ["ukazatele", "Finanční ukazatele"],
  ["esg", "ESG dotazník"],
  ["prilohy", "Seznam příloh"],
];

export function PackageDocument({
  data,
  pageMap,
  collect,
}: {
  data: PackageData;
  pageMap: PageMap;
  collect: PageMap;
}) {
  const r = data.analysis.result;
  const input = data.analysis.input;
  const years = input.years.slice(0, 3);
  const h = r.capacity.headline;
  return (
    <Document
      title={`Podklady k úvěru – ${data.company.name}`}
      author={data.company.name}
      language="cs"
      creator="Úvěrová připravenost"
      producer="Úvěrová připravenost"
    >
      {/* Titulní strana + obsah */}
      <Page size="A4" style={[s.page, { paddingTop: 70 }]}>
        <View
          style={{
            backgroundColor: C.primary,
            marginHorizontal: -50,
            marginTop: -70,
            paddingHorizontal: 50,
            paddingTop: 70,
            paddingBottom: 40,
          }}
        >
          <Text style={[s.eyebrow, { color: C.primaryLine }]}>
            Podklady k žádosti o podnikatelský úvěr
          </Text>
          <Text
            style={{
              fontSize: 26,
              fontWeight: 700,
              color: "#ffffff",
              marginTop: 6,
              lineHeight: 1.25,
            }}
          >
            {data.company.name}
          </Text>
          <Text style={{ fontSize: 10, color: C.primaryLine, marginTop: 6 }}>
            IČO {data.company.ico}
            {data.company.dic ? ` · DIČ ${data.company.dic}` : ""}
            {data.company.address ? ` · ${data.company.address}` : ""}
          </Text>
        </View>
        <View style={[s.row, { marginTop: 24 }]}>
          <KeyFigure label="Účel" value={data.request.purposeLabel} />
          <KeyFigure label="Požadovaná částka" value={czk(data.request.amount)} />
          <KeyFigure label="Datum" value={formatDate(data.generatedAt)} />
        </View>
        <Text style={[s.h3, { marginTop: 28 }]}>Obsah</Text>
        {TOC.map(([key, label], i) => (
          <View
            key={key}
            style={[
              s.row,
              {
                justifyContent: "space-between",
                borderBottomWidth: 0.5,
                borderBottomColor: C.line,
                paddingVertical: 6,
              },
            ]}
          >
            <Text style={{ color: C.text }}>
              {i + 1}. {label}
            </Text>
            <Text style={{ color: C.muted }}>{pageMap[key] ? `str. ${pageMap[key]}` : ""}</Text>
          </View>
        ))}
        {data.attachments.map((a) => (
          <View
            key={a.no}
            style={[
              s.row,
              { justifyContent: "space-between", paddingVertical: 3, paddingLeft: 12 },
            ]}
          >
            <Text style={{ fontSize: 9 }}>
              Příloha č. {a.no}: {a.title}
            </Text>
            <Text style={[s.muted, { fontSize: 9 }]}>str. {a.startPage}</Text>
          </View>
        ))}
        <Text style={s.note}>
          Podklady připravila firma ve spolupráci s aplikací Úvěrová připravenost. Čísla pocházejí z
          přiložených dokumentů, které firma zkontrolovala a potvrdila. Orientační výpočty nejsou
          nabídkou ani příslibem úvěru.
        </Text>
        <Text style={[s.muted, { position: "absolute", bottom: 30, left: 50 }]}>
          Verze balíčku {data.version} · vytvořeno {formatDate(data.generatedAt)}
        </Text>
      </Page>

      {/* Shrnutí firmy */}
      <Page size="A4" style={s.page}>
        <Header data={data} />
        <Marker k="firma" map={collect} />
        <Text style={s.eyebrow}>1 · Kdo jsme</Text>
        <Text style={s.h1}>Shrnutí firmy</Text>
        {data.texts.companySummary.split(/\n+/).map((para, i) => (
          <Text key={i} style={s.p}>
            {para}
          </Text>
        ))}
        <Text style={s.h3}>Klíčová čísla{years[0] ? ` za rok ${years[0].period}` : ""}</Text>
        <View style={s.row}>
          <KeyFigure label="Tržby" value={czk(r.metrics.revenue.value)} />
          <KeyFigure label="Provozní zisk (EBITDA)" value={czk(r.metrics.ebitda.value)} />
          <KeyFigure
            label="Dluh ÷ EBITDA"
            value={metricDisplay("debtToEbitda", r.metrics.debtToEbitda.value)}
          />
          <KeyFigure
            label="Vlastní kapitál"
            value={metricDisplay("equityRatio", r.metrics.equityRatio.value)}
          />
        </View>
        <Text style={s.h3}>O firmě</Text>
        <Table
          head={["Údaj", "Hodnota"]}
          widths={[35, 65]}
          rows={[
            ["Obchodní jméno", data.company.name],
            ["Právní forma", data.company.legalForm],
            ["IČO / DIČ", `${data.company.ico}${data.company.dic ? ` / ${data.company.dic}` : ""}`],
            ["Sídlo", data.company.address ?? "—"],
            ["Vznik", data.company.foundedOn ? formatDate(data.company.foundedOn) : "—"],
            ["Délka podnikání", metricDisplay("historyMonths", r.metrics.historyMonths.value)],
            [
              "Obor (CZ-NACE)",
              data.company.nace.length ? data.company.nace.slice(0, 4).join(", ") : "—",
            ],
          ]}
        />
        <Text style={[s.muted, { marginTop: 6 }]}>
          Zdroj údajů o firmě: veřejné registry (ARES), stav ke dni vytvoření balíčku.
        </Text>
      </Page>

      {/* Účel */}
      <Page size="A4" style={s.page}>
        <Header data={data} />
        <Marker k="ucel" map={collect} />
        <Text style={s.eyebrow}>2 · Na co peníze potřebujeme</Text>
        <Text style={s.h1}>Účel úvěru a využití peněz</Text>
        {data.texts.purposeText.split(/\n+/).map((para, i) => (
          <Text key={i} style={s.p}>
            {para}
          </Text>
        ))}
        <Text style={s.h3}>Plán využití peněz</Text>
        <Table
          head={["Položka", "Částka"]}
          widths={[70, 30]}
          align={["left", "right"]}
          rows={[
            ...data.usage.map((u) => [u.item, czk(u.amount)]),
            ["Celkem", czk(data.usage.reduce((a, b) => a + b.amount, 0))],
          ]}
        />
      </Page>

      {/* Cashflow */}
      <Page size="A4" style={s.page}>
        <Header data={data} />
        <Marker k="cashflow" map={collect} />
        <Text style={s.eyebrow}>3 · Jak budeme splácet</Text>
        <Text style={s.h1}>Plán splácení</Text>
        {data.plan ? (
          <>
            <Text style={s.p}>
              Orientační plán pro úvěr {czk(data.plan.amount)} se splatností{" "}
              {termLabel(data.plan.termMonths)}. Počítáme s provozním ziskem na úrovni posledního
              roku ({czk(data.plan.ebitda)} ročně) bez růstu a se stávajícími splátkami{" "}
              {czk(data.plan.existingMonthly)} měsíčně po celou dobu.
            </Text>
            <Table
              head={[
                "Rok",
                "EBITDA",
                "Stávající splátky",
                "Nový úvěr",
                "Zbývá",
                "Krytí (DSCR)",
                "Zůstatek úvěru",
              ]}
              widths={[10, 16, 16, 15, 15, 12, 16]}
              align={["left", "right", "right", "right", "right", "right", "right"]}
              rows={data.plan.years.map((y) => [
                `${y.year}.`,
                czk(y.ebitda),
                czk(y.existingPayments),
                czk(y.newPayments),
                czk(y.cashAfter),
                y.dscr === null ? "—" : formatDecimal(y.dscr, 2),
                czk(y.balanceEnd),
              ])}
            />
            <CashflowChart years={data.plan.years} />
            <Text style={s.note}>
              Kalkulační sazba {formatPercent(data.plan.annualRate, 1)} slouží jen pro výpočet
              splátky a není nabídkou banky. Skutečné podmínky určí banka.
            </Text>
          </>
        ) : (
          <Text style={s.p}>
            Plán splácení zatím nejde sestavit – chybí potvrzený provozní zisk nebo požadovaná
            částka.
          </Text>
        )}
      </Page>

      {/* Ukazatele */}
      <Page size="A4" style={s.page}>
        <Header data={data} />
        <Marker k="ukazatele" map={collect} />
        <Text style={s.eyebrow}>4 · Čísla</Text>
        <Text style={s.h1}>Finanční ukazatele</Text>
        {years.length ? (
          <>
            <Text style={s.h3}>Výsledovka</Text>
            <Table
              head={["Položka", ...years.map((y) => y.period)]}
              widths={[40, ...years.map(() => 60 / years.length)]}
              align={["left", ...years.map(() => "right" as const)]}
              rows={(
                [
                  ["Tržby", "revenue"],
                  ["Provozní výsledek hospodaření", "operatingProfit"],
                  ["Odpisy", "depreciation"],
                  ["Výsledek hospodaření před zdaněním", "profitBeforeTax"],
                  ["Nákladové úroky", "interestExpense"],
                  ["Základ daně", "taxBase"],
                ] as const
              )
                .filter(([, k]) => years.some((y) => y[k]))
                .map(([label, k]) => [label, ...years.map((y) => czk(y[k]?.value))])}
            />
          </>
        ) : null}
        {input.balance ? (
          <>
            <Text style={s.h3}>Rozvaha {input.balance.period ?? ""}</Text>
            <Table
              head={["Položka", "Hodnota"]}
              widths={[60, 40]}
              align={["left", "right"]}
              rows={(
                [
                  ["Aktiva celkem", input.balance.totalAssets],
                  ["Vlastní kapitál", input.balance.equity],
                  ["Cizí zdroje", input.balance.liabilities],
                  ["Úvěry od bank", input.balance.bankDebt],
                  ["Peněžní prostředky", input.balance.cash],
                ] as const
              )
                .filter(([, v]) => v)
                .map(([label, v]) => [label, czk(v?.value)])}
            />
          </>
        ) : null}
        <Text style={s.h3}>Ukazatele</Text>
        <Table
          head={["Ukazatel", "Hodnota", "Jak počítáno"]}
          widths={[30, 18, 52]}
          align={["left", "right", "left"]}
          rows={(
            [
              "ebitda",
              "ebitdaMargin",
              "revenueTrend",
              "debt",
              "debtToEbitda",
              "equityRatio",
              "existingMonthlyPayments",
              "dscr",
              "dscrWithRequest",
              "liquidityMonths",
            ] as const
          )
            .filter((k) => r.metrics[k].value !== null)
            .map((k) => [
              METRIC_INFO[k]?.label ?? k,
              metricDisplay(k, r.metrics[k].value),
              r.metrics[k].formula,
            ])}
        />
        <Text style={[s.muted, { marginTop: 6 }]}>
          Všechny hodnoty pocházejí z přiložených dokumentů a byly potvrzeny firmou. Orientační
          hodnocení připravenosti: {r.score} ze 100
          {h
            ? `, orientační rozpětí ${czk(h.low)} – ${czk(h.high)} na ${termLabel(h.termMonths)}`
            : ""}{" "}
          (pravidla verze {data.analysis.rulesVersion ?? "—"}). Nejde o nabídku ani příslib úvěru.
        </Text>
      </Page>

      {/* ESG */}
      <Page size="A4" style={s.page}>
        <Header data={data} />
        <Marker k="esg" map={collect} />
        <Text style={s.eyebrow}>5 · Udržitelnost</Text>
        <Text style={s.h1}>ESG dotazník</Text>
        {data.esg ? (
          <>
            {!data.esg.complete ? <Text style={s.note}>Dotazník není vyplněný celý.</Text> : null}
            {ESG_SECTIONS.map((sec) => (
              <View key={sec.id}>
                <Text style={s.h3}>{sec.title}</Text>
                <Table
                  head={["Otázka", "Odpověď"]}
                  widths={[72, 28]}
                  rows={ESG_QUESTIONS.filter((q) => q.section === sec.id).map((q) => [
                    q.text,
                    answerLabel(q, data.esg!.answers[q.id]),
                  ])}
                />
              </View>
            ))}
            <Text style={[s.muted, { marginTop: 6 }]}>
              Otázky jsou zjednodušené pro malé firmy; oficiální formulář podle vzoru České bankovní
              asociace doplní poradce.
            </Text>
          </>
        ) : (
          <Text style={s.p}>ESG dotazník zatím není vyplněný.</Text>
        )}
      </Page>

      {/* Přílohy */}
      <Page size="A4" style={s.page}>
        <Header data={data} />
        <Marker k="prilohy" map={collect} />
        <Text style={s.eyebrow}>6 · Dokumenty</Text>
        <Text style={s.h1}>Seznam příloh</Text>
        {data.attachments.length ? (
          <Table
            head={["Č.", "Dokument", "Období", "Soubor", "Strana"]}
            widths={[7, 33, 14, 34, 12]}
            align={["left", "left", "left", "left", "right"]}
            rows={data.attachments.map((a) => [
              String(a.no),
              docTypeLabels[a.docType as DocType] ?? a.title,
              a.period ?? "—",
              a.filename,
              String(a.startPage),
            ])}
          />
        ) : (
          <Text style={s.p}>Bez příloh.</Text>
        )}
        <Text style={[s.muted, { marginTop: 8 }]}>
          Přílohy jsou kopie dokumentů nahraných firmou, spojené za tímto seznamem.
        </Text>
      </Page>
    </Document>
  );
}

/** Tabulková příloha (CSV/XLSX) převedená do PDF. */
export function TableAttachment({ title, text }: { title: string; text: string }) {
  const rows = text
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .slice(0, 400);
  return (
    <Document>
      <Page size="A4" style={[s.page, { fontSize: 8 }]}>
        <Text style={s.h2}>{title}</Text>
        {rows.map((line, i) => (
          <View key={i} style={[s.tr, i % 2 ? { backgroundColor: C.zebra } : {}]} wrap={false}>
            {line
              .split(";")
              .slice(0, 8)
              .map((cell, j, arr) => (
                <Text key={j} style={[s.td, { fontSize: 8, width: `${100 / arr.length}%` }]}>
                  {cell}
                </Text>
              ))}
          </View>
        ))}
      </Page>
    </Document>
  );
}

/** Samostatný export ESG dotazníku. */
export function EsgDocument({
  company,
  answers,
  generatedAt,
}: {
  company: string;
  answers: Record<string, string>;
  generatedAt: string;
}) {
  return (
    <Document
      title={`ESG dotazník – ${company}`}
      language="cs"
      creator="Úvěrová připravenost"
      producer="Úvěrová připravenost"
    >
      <Page size="A4" style={s.page}>
        <Text style={s.eyebrow}>ESG dotazník pro banku</Text>
        <Text style={s.h1}>{company}</Text>
        <Text style={s.muted}>
          Vyplněno {formatDate(generatedAt)}. Zjednodušené otázky pro malé firmy – oficiální
          formulář podle vzoru České bankovní asociace doplní poradce.
        </Text>
        {ESG_SECTIONS.map((sec) => (
          <View key={sec.id}>
            <Text style={s.h3}>{sec.title}</Text>
            <Table
              head={["Otázka", "Odpověď"]}
              widths={[72, 28]}
              rows={ESG_QUESTIONS.filter((q) => q.section === sec.id).map((q) => [
                q.text,
                answerLabel(q, answers[q.id]),
              ])}
            />
          </View>
        ))}
        <Text
          style={{ position: "absolute", bottom: 26, right: 50, fontSize: 7.5, color: C.muted }}
          render={({ pageNumber, totalPages }) => `Strana ${pageNumber} z ${totalPages}`}
          fixed
        />
      </Page>
    </Document>
  );
}
