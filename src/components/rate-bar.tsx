import { cn } from "@/lib/utils";

const CELLS = 10;

type RateBarProps = {
  /** Win rate from 0 to 1; drawn in whole cells. */
  value: number;
  className?: string;
};

/**
 * A row of ten cells, filled whole from the left. The exact figure beside it
 * carries the number; the cells only show how far it reaches. A win rate and
 * a pod's progress through its tier are both drawn this way.
 */
export function CellBar({
  filled,
  of = CELLS,
  className,
  cellClassName,
}: {
  /** How many cells are filled, from 0 to `of`. */
  filled: number;
  /** How many cells the row has. */
  of?: number;
  className?: string;
  cellClassName?: string;
}) {
  const count = Math.max(0, Math.floor(of));
  const lit = Math.min(count, Math.max(0, Math.floor(filled)));

  return (
    <span aria-hidden="true" className={cn("inline-flex items-end gap-px md:gap-0.5", className)}>
      {Array.from({ length: count }, (_, index) => (
        <span
          key={index}
          className={cn("h-3 w-1.5 md:h-3.5 md:w-2", index < lit ? "bg-foreground" : "bg-cell", cellClassName)}
        />
      ))}
    </span>
  );
}

/** A win rate as ten cells, filled whole. The percentage beside it carries the exact number. */
export function RateBar({ value, className }: RateBarProps) {
  return <CellBar filled={Math.floor(value * CELLS + 1e-6)} className={className} />;
}
