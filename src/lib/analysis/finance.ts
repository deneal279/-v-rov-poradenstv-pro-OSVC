/** Anuitní splátka (měsíčně) pro jistinu, roční sazbu a počet měsíců. */
export function annuityPayment(principal: number, annualRate: number, months: number) {
  if (principal <= 0 || months <= 0) return 0;
  const i = annualRate / 12;
  if (i === 0) return principal / months;
  return (principal * i) / (1 - Math.pow(1 + i, -months));
}

/** Jistina, kterou splatí daná měsíční splátka (současná hodnota anuity). */
export function principalFromPayment(payment: number, annualRate: number, months: number) {
  if (payment <= 0 || months <= 0) return 0;
  const i = annualRate / 12;
  if (i === 0) return payment * months;
  return (payment * (1 - Math.pow(1 + i, -months))) / i;
}

export const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);

/** Variační koeficient (směrodatná odchylka / průměr) – kolísání příjmů. */
export function coefficientOfVariation(xs: number[]) {
  if (xs.length < 2) return null;
  const m = mean(xs);
  if (m <= 0) return null;
  const variance = xs.reduce((s, x) => s + (x - m) ** 2, 0) / xs.length;
  return Math.sqrt(variance) / m;
}

export function monthsBetween(fromIso: string, toIso: string) {
  const a = new Date(fromIso);
  const b = new Date(toIso);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null;
  return Math.max(
    0,
    (b.getUTCFullYear() - a.getUTCFullYear()) * 12 +
      (b.getUTCMonth() - a.getUTCMonth()) -
      (b.getUTCDate() < a.getUTCDate() ? 1 : 0),
  );
}

export const roundDown = (x: number, step: number) => Math.floor(x / step) * step;
