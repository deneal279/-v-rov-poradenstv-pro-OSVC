/** Text hlavního tlačítka, dokud chybí povinné dokumenty: říká přesně, co chybí (česká plurálová pravidla). */
export function missingLabel(missing: number) {
  if (missing <= 0) return "Nahrajte a zkontrolujte dokumenty";
  if (missing === 1) return "Nahrajte ještě 1 povinný dokument";
  if (missing < 5) return `Nahrajte ještě ${missing} povinné dokumenty`;
  return `Nahrajte ještě ${missing} povinných dokumentů`;
}
