# Úvěrová připravenost pro malé firmy a OSVČ

Webová aplikace, která firmě spočítá úvěrovou připravenost, odhadne realistickou výši úvěru, ukáže, co chybí, a připraví balíček podkladů pro banku. Pravidla projektu jsou v [`CLAUDE.md`](./CLAUDE.md), dokumentace v [`docs/`](./docs).

## Spuštění

Vyžaduje Node.js 22+.

```bash
npm install
```

```bash
npm run dev
```

Aplikace běží na http://localhost:3000, design systém na http://localhost:3000/design.

## Kontroly

| Příkaz | Co dělá |
|---|---|
| `npm run check` | typecheck + lint + unit testy |
| `npm run typecheck` | TypeScript |
| `npm run lint` | ESLint |
| `npm test` | Vitest (logika, formáty, kontrast barev) |
| `npm run test:e2e` | Playwright + axe (přístupnost, mobil i desktop) |
| `npm run format` | Prettier |
