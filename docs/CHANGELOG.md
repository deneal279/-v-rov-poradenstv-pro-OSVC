# Changelog

Formát podle [Keep a Changelog](https://keepachangelog.com/cs/1.1.0/), data ve tvaru RRRR-MM-DD.

## [Nevydáno]

### Přidáno – fáze 2: základ projektu a design systém (2026-11-30)
- Next.js 16 (App Router, TypeScript strict, Cache Components), Tailwind CSS v4, ESLint + Prettier (řazení Tailwind tříd).
- Design tokeny v `src/app/globals.css`: primární barva Petrolej, neutrální a sémantické škály, typografie, zaoblení, stíny, mřížka, motion, `prefers-reduced-motion`.
- Písmo Manrope self-hosted přes `next/font/local` (podmnožina s plnou češtinou, 35 kB).
- Komponenty v `src/components/ui/`: Button, Field/Label/Input, IcoInput, MoneyInput, Select, Checkbox, FileDropzone + UploadItem, Stepper, ProgressRing, ProgressBar, StatCard, MoneyValue, SourceBadge, InfoTooltip, EmptyState, Skeleton, Toast, Alert, Dialog, Sheet, Badge, CaseStatusBadge, DataTable, Card, Spinner.
- `src/lib/format.ts` (české formáty částek, dat, čísel), `src/lib/ico.ts` (validace IČO).
- Stránka `/design` a `/design/mobil` se všemi komponentami ve všech stavech (jen ve vývoji, v produkci 404).
- Testy: Vitest (formáty, IČO, kontrast 26 barevných dvojic), Playwright + axe (WCAG 2.2 AA na mobilu i desktopu, chování IČO, částky, dialogu a tabulky).
- Dokumentace `docs/design-system.md`.

### Přidáno – fáze 1: zadání (2026-11-30)
- `CLAUDE.md`, `docs/PRD.md`, `user-flows.md`, `sitemap.md`, `data-model.md`, `architecture.md`, `roadmap.md`.
