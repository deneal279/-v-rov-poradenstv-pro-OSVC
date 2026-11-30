import { annuityPayment } from "@/lib/analysis/finance";

export type RepaymentYear = {
  year: number;
  /** Provozní zisk (EBITDA) – předpoklad: na úrovni posledního roku, bez růstu. */
  ebitda: number;
  existingPayments: number;
  newPayments: number;
  interest: number;
  principal: number;
  balanceEnd: number;
  /** Co zbude po všech splátkách. */
  cashAfter: number;
  dscr: number | null;
};

/**
 * Orientační plán splácení po letech (anuita, kalkulační sazba). Deterministický.
 * Stávající splátky držíme konstantní (konec jejich splatnosti neznáme – konzervativní předpoklad).
 */
export function repaymentPlan(input: {
  ebitda: number;
  existingMonthly: number;
  amount: number;
  annualRate: number;
  termMonths: number;
}): RepaymentYear[] {
  const monthly = annuityPayment(input.amount, input.annualRate, input.termMonths);
  const i = input.annualRate / 12;
  let balance = input.amount;
  const years: RepaymentYear[] = [];
  const count = Math.ceil(input.termMonths / 12);
  for (let y = 1; y <= count; y++) {
    let interest = 0;
    let principal = 0;
    let paid = 0;
    for (let m = 1; m <= 12 && (y - 1) * 12 + m <= input.termMonths; m++) {
      const int = balance * i;
      const pay = Math.min(monthly, balance + int);
      interest += int;
      principal += pay - int;
      paid += pay;
      balance = Math.max(0, balance - (pay - int));
    }
    const existing = input.existingMonthly * 12;
    const service = existing + paid;
    years.push({
      year: y,
      ebitda: Math.round(input.ebitda),
      existingPayments: Math.round(existing),
      newPayments: Math.round(paid),
      interest: Math.round(interest),
      principal: Math.round(principal),
      balanceEnd: Math.round(balance),
      cashAfter: Math.round(input.ebitda - service),
      dscr: service > 0 ? input.ebitda / service : null,
    });
  }
  return years;
}
