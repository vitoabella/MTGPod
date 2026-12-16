import { cn } from "@/lib/utils";

const FIELD =
  "h-11 w-full border-2 border-border bg-background px-2 text-base text-foreground placeholder:text-ink-faint focus-visible:border-foreground md:h-10";
const STEP_BUTTON =
  "flex h-11 w-11 shrink-0 items-center justify-center border-2 border-border bg-background text-foreground hover:border-foreground focus-visible:border-foreground disabled:cursor-not-allowed disabled:border-border disabled:text-ink-faint md:h-10 md:w-10";

/**
 * One step along a number box. From an empty box either arrow starts at the
 * floor, so a required turn can be set without typing.
 */
export function stepNumber(current: string, delta: 1 | -1, min: number, max: number): string {
  const parsed = Number(current);
  const empty = current.trim() === "" || !Number.isFinite(parsed);
  const base = empty ? (delta === 1 ? min - 1 : min) : Math.trunc(parsed);
  return String(Math.min(max, Math.max(min, base + delta)));
}

/** A stepped pixel chevron, the same arrow that opens a game in the log, one step larger. */
function StepArrow({ direction }: { direction: "left" | "right" }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex flex-col items-center gap-[2px]",
        direction === "right" ? "-rotate-90" : "rotate-90",
      )}
    >
      <span className="h-[2px] w-[14px] bg-current" />
      <span className="h-[2px] w-[10px] bg-current" />
      <span className="h-[2px] w-[6px] bg-current" />
      <span className="h-[2px] w-[2px] bg-current" />
    </span>
  );
}

type NumberStepperProps = {
  id: string;
  /** What the box shows, as text, so typing is never rewritten under the typist. */
  value: string;
  min: number;
  max: number;
  onChange: (value: string) => void;
  /** Spoken names for the two arrows. */
  decreaseLabel: string;
  increaseLabel: string;
  invalid?: boolean;
  describedBy?: string;
};

/** A number box with a left and a right arrow: click to step, or type the number. Its label is the caller's. */
export function NumberStepper({
  id,
  value,
  min,
  max,
  onChange,
  decreaseLabel,
  increaseLabel,
  invalid = false,
  describedBy,
}: NumberStepperProps) {
  const parsed = Number(value);
  const empty = value.trim() === "" || !Number.isFinite(parsed);

  return (
    <div className="flex items-stretch">
      <button
        type="button"
        aria-label={decreaseLabel}
        className={STEP_BUTTON}
        disabled={!empty && parsed <= min}
        onClick={() => onChange(stepNumber(value, -1, min, max))}
      >
        <StepArrow direction="left" />
      </button>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={cn(
          FIELD,
          "min-w-0 flex-1 border-x-0 text-center [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
          invalid && "border-destructive",
        )}
      />
      <button
        type="button"
        aria-label={increaseLabel}
        className={STEP_BUTTON}
        disabled={!empty && parsed >= max}
        onClick={() => onChange(stepNumber(value, 1, min, max))}
      >
        <StepArrow direction="right" />
      </button>
    </div>
  );
}
