export default function HomePage() {
  return (
    <main className="container-page flex min-h-dvh flex-col justify-center gap-4 py-16">
      <p className="text-sm font-semibold text-primary">Připravujeme</p>
      <h1 className="max-w-2xl text-4xl font-bold tracking-display text-foreground sm:text-5xl">
        Zjistěte, kolik si vaše firma může půjčit. Zdarma a bez závazků.
      </h1>
      <p className="max-w-xl text-lg text-muted-foreground">
        Aplikace je ve vývoji. Výsledek nebude příslibem úvěru – konečné slovo má vždy poradce a
        banka.
      </p>
    </main>
  );
}
