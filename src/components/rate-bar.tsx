import { cn } from "@/lib/utils";

const CELLS = 10;

type RateBarProps = {
  /** Win rate from 0 to 1; drawn in whole cells. */
  value: number;
  className?: string;
};

/** A win rate as ten cells, filled whole. The percentage beside it carries the exact number. */
export function RateBar({ value, className }: RateBarProps) {
  const filled = Math.floor(value * CELLS + 1e-6);

  return (
    <span aria-hidden="true" className={cn("inline-flex items-end gap-px md:gap-0.5", className)}>
      {Array.from({ length: CELLS }, (_, index) => (
        <span
          key={index}
          className={cn("h-3 w-1.5 md:h-3.5 md:w-2", index < filled ? "bg-foreground" : "bg-cell")}
        />
      ))}
    </span>
  );
}
