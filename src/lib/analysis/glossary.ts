/** Ukazatele v detailu výpočtu: název a vysvětlení pro laika („Co to znamená?“). */
export const METRIC_INFO: Record<string, { label: string; term: string; explain: string }> = {
  revenue: {
    label: "Tržby za rok",
    term: "Tržby",
    explain: "Kolik firma za rok utržila, před odečtením nákladů.",
  },
  ebitda: {
    label: "Provozní zisk (EBITDA)",
    term: "EBITDA",
    explain:
      "Zisk z běžného provozu před úroky, daněmi a odpisy. Banky z něj odhadují, kolik peněz zbude na splátky. U OSVČ používáme náhradu ze základu daně nebo z výpisů po odečtení životních nákladů.",
  },
  ebitdaMargin: {
    label: "Ziskovost",
    term: "Ziskovost (marže EBITDA)",
    explain: "Kolik z každé koruny tržeb zůstane jako provozní zisk.",
  },
  revenueTrend: {
    label: "Meziroční změna tržeb",
    term: "Trend tržeb",
    explain: "O kolik procent tržby vzrostly nebo klesly proti předchozímu roku.",
  },
  debt: {
    label: "Dluhy u bank a leasingů",
    term: "Zadlužení",
    explain: "Zůstatek úvěrů a leasingů, které firma splácí.",
  },
  debtToEbitda: {
    label: "Dluh ÷ EBITDA",
    term: "Poměr dluhu k EBITDA",
    explain:
      "Za kolik let by firma splatila dluhy ze svého provozního zisku. Banky obvykle chtějí méně než 3–4.",
  },
  equityRatio: {
    label: "Podíl vlastního kapitálu",
    term: "Vlastní kapitál",
    explain: "Jaká část majetku firmy je z vlastních peněz, ne z dluhů.",
  },
  leverage: {
    label: "Zadluženost (cizí zdroje ÷ aktiva)",
    term: "Zadluženost",
    explain: "Jaká část majetku je financovaná cizími penězi (úvěry, dodavatelé).",
  },
  existingMonthlyPayments: {
    label: "Současné splátky měsíčně",
    term: "Splátky",
    explain: "Kolik teď měsíčně splácíte na úvěrech a leasingu.",
  },
  dscr: {
    label: "DSCR dnes",
    term: "DSCR",
    explain:
      "Krytí dluhové služby: kolikrát provozní zisk pokryje roční splátky. 1,0 znamená, že na splátky padne celý zisk; banky chtějí rezervu, obvykle aspoň 1,2–1,3.",
  },
  dscrWithRequest: {
    label: "DSCR včetně nového úvěru",
    term: "DSCR s novým úvěrem",
    explain: "Totéž jako DSCR, ale počítáme i se splátkou úvěru, o který žádáte.",
  },
  liquidityMonths: {
    label: "Rezerva na účtu (měsíce výdajů)",
    term: "Likvidita",
    explain: "Na kolik měsíců běžných výdajů vystačí průměrný zůstatek na účtu.",
  },
  inflowVolatility: {
    label: "Kolísání příjmů",
    term: "Sezónnost",
    explain: "Jak moc se liší příjmy mezi měsíci. Vysoké kolísání = sezónní podnikání.",
  },
  historyMonths: {
    label: "Délka podnikání",
    term: "Historie",
    explain: "Jak dlouho firma existuje podle registru.",
  },
  dataCompleteness: {
    label: "Úplnost podkladů",
    term: "Úplnost",
    explain: "Kolik klíčových údajů máme potvrzených z dokumentů.",
  },
};
