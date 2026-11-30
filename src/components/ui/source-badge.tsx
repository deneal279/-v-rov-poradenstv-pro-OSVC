import * as React from "react";
import { Building2, FileText, PencilLine, Sparkles, UserRoundCheck } from "lucide-react";
import { cn } from "@/lib/utils";

/** Odkud číslo pochází – viz extracted_values.source_type v docs/data-model.md. */
export type SourceType = "document" | "registry" | "user" | "advisor";

const meta: Record<SourceType, { prefix: string; icon: typeof FileText }> = {
  document: { prefix: "Z dokumentu", icon: FileText },
  registry: { prefix: "Z registru", icon: Building2 },
  user: { prefix: "Zadali jste", icon: PencilLine },
  advisor: { prefix: "Upravil poradce", icon: UserRoundCheck },
};

export interface SourceBadgeProps {
  source: SourceType;
  /** Upřesnění: „Daňové přiznání 2025, str. 2“, „ARES“… */
  detail?: string;
  /** Hodnota přečtená AI s nízkou jistotou – vyzveme k ověření. */
  needsReview?: boolean;
  /** Když je zadáno, štítek je tlačítko (otevře náhled zdroje nebo opravu). */
  onClick?: () => void;
  className?: string;
}

export function SourceBadge({ source, detail, needsReview, onClick, className }: SourceBadgeProps) {
  const { prefix, icon: Icon } = meta[source];
  const content = (
    <>
      {needsReview ? <Sparkles aria-hidden /> : <Icon aria-hidden />}
      <span className="truncate">
        {needsReview ? "Ověřte prosím · " : null}
        {prefix}
        {detail ? `: ${detail}` : null}
      </span>
    </>
  );
  const classes = cn(
    "inline-flex max-w-full items-center gap-1 rounded-xs text-xs leading-5 font-medium [&_svg]:size-3.5 [&_svg]:shrink-0",
    needsReview ? "bg-warning-50 px-1.5 text-warning-700" : "text-muted-foreground",
    onClick
      ? "cursor-pointer underline decoration-neutral-300 underline-offset-2 hover:text-foreground hover:decoration-current"
      : null,
    className,
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={classes}>
        {content}
      </button>
    );
  }
  return <span className={classes}>{content}</span>;
}
