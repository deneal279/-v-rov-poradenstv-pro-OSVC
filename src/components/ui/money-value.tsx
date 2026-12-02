import { cn } from "@/lib/utils";
import { formatCzk, formatNumber } from "@/lib/format";

const sizes = {
  sm: "text-sm font-semibold",
  md: "text-base font-semibold",
  lg: "text-2xl font-bold tracking-heading",
  xl: "text-3xl font-extrabold tracking-display sm:text-4xl",
} as const;

type MoneyValueProps = {
  size?: keyof typeof sizes;
  /** Předpona „orientačně“ – pro všechny odhady (není příslib). */
  approximate?: boolean;
  decimals?: boolean;
  className?: string;
} & (
  | { value: number | null | undefined; min?: never; max?: never }
  | { min: number; max: number; value?: never }
);

/**
 * Částka v českém formátu s tabulkovými číslicemi.
 * Hodnotu nese i strojově v elementu <data>.
 */
export function MoneyValue(props: MoneyValueProps) {
  const { size = "md", approximate = false, decimals = false, className } = props;
  const classes = cn("whitespace-nowrap text-foreground nums", sizes[size], className);

  if (props.min !== undefined && props.max !== undefined) {
    // Rozpětí se smí zalomit jen u pomlčky, nikdy uvnitř částky.
    return (
      <span className={cn(classes, "whitespace-normal")}>
        {approximate ? (
          <span className="mr-1 align-middle text-[0.6em] font-medium text-muted-foreground">
            orientačně
          </span>
        ) : null}
        <data value={`${props.min}-${props.max}`}>
          <span className="whitespace-nowrap">{formatNumber(props.min)}</span>
          {" – "}
          <span className="whitespace-nowrap">{formatCzk(props.max)}</span>
        </data>
      </span>
    );
  }

  if (props.value === null || props.value === undefined) {
    return (
      <span className={cn(classes, "text-subtle-foreground")}>
        <span aria-hidden>—</span>
        <span className="sr-only">neuvedeno</span>
      </span>
    );
  }

  return (
    <span className={classes}>
      {approximate ? (
        <span className="mr-1 align-middle text-[0.6em] font-medium text-muted-foreground">
          orientačně
        </span>
      ) : null}
      <data value={props.value}>{formatCzk(props.value, { decimals })}</data>
    </span>
  );
}
