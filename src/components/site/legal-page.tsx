import { Alert } from "@/components/ui/alert";
import { formatDate } from "@/lib/format";
import { Breadcrumbs } from "./breadcrumbs";

export type LegalSection = { title: string; points: string[] };

/** Šablona právní stránky. Obsah je osnova – texty musí doplnit právník. */
export function LegalPage({
  title,
  path,
  intro,
  sections,
  updated = "2026-11-30",
}: {
  title: string;
  path: string;
  intro: string;
  sections: LegalSection[];
  updated?: string;
}) {
  return (
    <div className="container-page flex max-w-3xl flex-col gap-6 py-8 sm:py-12">
      <Breadcrumbs items={[{ name: title, path }]} />
      <h1 className="text-3xl font-extrabold tracking-display text-foreground sm:text-4xl">
        {title}
      </h1>
      <p className="text-sm text-muted-foreground">
        Účinnost od: [DOPLNIT] · Poslední úprava:{" "}
        <time dateTime={updated}>{formatDate(updated)}</time>
      </p>
      <Alert tone="warning" title="Šablona – text doplní právník">
        Tato stránka obsahuje jen osnovu. Před spuštěním webu ji musí zpracovat právník. [DOPLNIT
        právníkem]
      </Alert>
      <p className="text-[1.0625rem] leading-7 text-neutral-800">{intro}</p>
      {sections.map((section, index) => (
        <section key={section.title} className="flex flex-col gap-3">
          <h2 className="text-xl font-bold tracking-heading text-foreground">
            {index + 1}. {section.title}
          </h2>
          <ul className="flex list-disc flex-col gap-2 pl-6 text-[1.0625rem] leading-7 text-neutral-800 marker:text-petrol-500">
            {section.points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
