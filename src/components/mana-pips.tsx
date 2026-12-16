import type { ManaColor } from "@shared/api";

import { cn } from "@/lib/utils";

const COLOR_NAMES: Record<ManaColor, string> = {
  W: "white",
  U: "blue",
  B: "black",
  R: "red",
  G: "green",
};

const FILL: Record<ManaColor, string> = {
  W: "bg-pip-w",
  U: "bg-pip-u",
  B: "bg-pip-b border border-ink-soft",
  R: "bg-pip-r",
  G: "bg-pip-g",
};

type ManaPipsProps = {
  colors: readonly ManaColor[];
  className?: string;
};

/** Color identity as pixel pips, the deck's facts given a shape. */
export function ManaPips({ colors, className }: ManaPipsProps) {
  if (colors.length === 0) {
    return <span aria-hidden="true" className={cn("inline-block", className)} />;
  }

  return (
    <span
      role="img"
      aria-label={`Color identity: ${colors.map((color) => COLOR_NAMES[color]).join(", ")}`}
      className={cn("inline-flex shrink-0 items-center gap-1", className)}
    >
      {colors.map((color) => (
        <span key={color} className={cn("inline-block size-3.5 md:size-4", FILL[color])} />
      ))}
    </span>
  );
}
