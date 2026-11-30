import type { MDXComponents } from "mdx/types";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Alert } from "@/components/ui/alert";
import { CalculatorCta } from "@/components/site/calculator-cta";

/** Styly obsahu článků (MDX). */
const components: MDXComponents = {
  h2: ({ className, ...props }) => (
    <h2
      className={cn(
        "mt-12 scroll-mt-24 text-2xl font-bold tracking-heading text-foreground sm:text-[1.75rem] sm:leading-9",
        className,
      )}
      {...props}
    />
  ),
  h3: ({ className, ...props }) => (
    <h3
      className={cn("mt-8 text-xl font-bold tracking-heading text-foreground", className)}
      {...props}
    />
  ),
  p: ({ className, ...props }) => (
    <p className={cn("mt-4 text-[1.0625rem] leading-7 text-neutral-800", className)} {...props} />
  ),
  ul: ({ className, ...props }) => (
    <ul
      className={cn(
        "mt-4 flex list-disc flex-col gap-2 pl-6 text-[1.0625rem] leading-7 text-neutral-800 marker:text-petrol-500",
        className,
      )}
      {...props}
    />
  ),
  ol: ({ className, ...props }) => (
    <ol
      className={cn(
        "mt-4 flex list-decimal flex-col gap-2 pl-6 text-[1.0625rem] leading-7 text-neutral-800 marker:font-semibold marker:text-petrol-700",
        className,
      )}
      {...props}
    />
  ),
  li: ({ className, ...props }) => <li className={cn("pl-1", className)} {...props} />,
  strong: ({ className, ...props }) => (
    <strong className={cn("font-semibold text-foreground", className)} {...props} />
  ),
  a: ({ href = "", className, ...props }) => {
    const classes = cn(
      "font-semibold text-primary underline decoration-petrol-300 underline-offset-4 hover:decoration-primary",
      className,
    );
    if (href.startsWith("/")) return <Link href={href} className={classes} {...props} />;
    return (
      <a href={href} className={classes} target="_blank" rel="noopener noreferrer" {...props} />
    );
  },
  blockquote: ({ className, ...props }) => (
    <blockquote
      className={cn("mt-6 border-l-4 border-petrol-300 pl-4 text-neutral-700 italic", className)}
      {...props}
    />
  ),
  table: ({ className, ...props }) => (
    // Posuvná oblast musí jít zaměřit klávesnicí (WCAG 2.1.1) – na mobilu se tabulky posouvají do strany.
    <div
      role="region"
      aria-label="Tabulka – na menším displeji ji posuňte do strany"
      tabIndex={0}
      className="mt-6 overflow-x-auto rounded-lg border border-border"
    >
      <table className={cn("w-full border-collapse text-left text-sm", className)} {...props} />
    </div>
  ),
  thead: (props) => <thead className="bg-neutral-50" {...props} />,
  th: ({ className, ...props }) => (
    <th
      scope="col"
      className={cn("border-b border-border px-4 py-3 font-semibold text-foreground", className)}
      {...props}
    />
  ),
  td: ({ className, ...props }) => (
    <td
      className={cn("border-b border-border px-4 py-3 align-top text-neutral-800", className)}
      {...props}
    />
  ),
  hr: () => <hr className="my-10 border-border" />,
  Callout: ({
    title,
    tone = "info",
    children,
  }: {
    title?: string;
    tone?: "info" | "warning" | "success";
    children: React.ReactNode;
  }) => (
    <Alert tone={tone} title={title} className="mt-6 [&_p]:mt-0 [&_p]:text-sm [&_p]:leading-6">
      {children}
    </Alert>
  ),
  CalculatorCta: () => <CalculatorCta className="mt-8" />,
};

export function useMDXComponents(): MDXComponents {
  return components;
}
