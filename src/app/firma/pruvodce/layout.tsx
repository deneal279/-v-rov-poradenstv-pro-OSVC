import { WizardRoadmap } from "@/components/app/wizard-roadmap";

/** Průvodce firmy: roadmapa kroků (mobil nahoře, desktop v levém sloupci) + obsah kroku. */
export default function WizardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[75rem] lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-4 lg:px-8">
      <div className="container-page pt-6 lg:px-0 lg:pt-0">
        <WizardRoadmap />
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
