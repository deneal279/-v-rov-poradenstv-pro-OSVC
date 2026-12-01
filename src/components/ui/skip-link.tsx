/** Odkaz „Přeskočit na obsah“ – první prvek stránky pro klávesnici a čtečky (viditelný při fokusu). */
export function SkipLink({ target = "obsah" }: { target?: string }) {
  return (
    <a
      href={`#${target}`}
      className="sr-only z-50 rounded-md bg-primary px-4 py-2 font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
    >
      Přeskočit na obsah
    </a>
  );
}
