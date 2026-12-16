import type { ManaColor } from "@/lib/pod";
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
  colors: ManaColor[];
  className?: string;
};

/** Color identity as pixel pips, the deck's facts given a shape. */
export function ManaPips({ colors, className }: ManaPipsProps) {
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
