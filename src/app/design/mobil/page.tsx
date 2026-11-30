import Link from "next/link";

const frames = [
  { width: 375, height: 812, label: "Mobil 375 px" },
  { width: 768, height: 1024, label: "Tablet 768 px" },
];

export default function DesignMobilePreview() {
  return (
    <main className="flex min-h-dvh flex-col gap-6 p-4 sm:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-heading">Náhled /design na mobilu a tabletu</h1>
        <Link
          href="/design"
          className="text-sm font-semibold text-primary underline underline-offset-4"
        >
          Zpět na desktop
        </Link>
      </div>
      <div className="flex flex-wrap items-start gap-8">
        {frames.map((frame) => (
          <figure key={frame.width} className="flex flex-col gap-2">
            <figcaption className="text-sm font-semibold text-muted-foreground">
              {frame.label}
            </figcaption>
            <iframe
              src="/design"
              title={`Design systém v šířce ${frame.label}`}
              width={frame.width}
              height={frame.height}
              className="rounded-xl border border-border-strong bg-surface shadow-lg"
            />
          </figure>
        ))}
      </div>
    </main>
  );
}
