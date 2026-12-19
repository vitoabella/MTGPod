import { POD_ACCENTS, POD_PATTERNS, type PodAccent, type PodPattern } from "@shared/api";
import {
  ACCENT_APPEARANCE,
  ACCENT_BORDER,
  ACCENT_TEXT,
  PATTERN_LABELS,
  accentStyle,
  patternStyle,
  type AccentAppearance,
} from "@/lib/pod-skin";
import { offeredChoices, useSite } from "@/lib/site";
import { cn } from "@/lib/utils";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";

type AccentPickerProps = {
  idPrefix: string;
  value: PodAccent | null;
  /** The pod's accent, for the inherited option and its preview. */
  podAccent: PodAccent;
  allowInherit?: boolean;
  /** The sentence under the choices, when the accent does something other than dress a pod's page. */
  note?: string;
  onChange: (accent: PodAccent | null) => void;
};

function AccentSwatch({ look, className }: { look: AccentAppearance; className?: string }) {
  return <span aria-hidden="true" className={cn("block h-7 w-full border-2 border-border", className)} style={{ backgroundColor: look.color }} />;
}

/** Six square accent choices, with the pod's own accent offered where a player may inherit it. */
export function AccentPicker({ idPrefix, value, podAccent, allowInherit = false, note, onChange }: AccentPickerProps) {
  const { site } = useSite();
  const podLook = ACCENT_APPEARANCE[podAccent];
  // Only the color schemes the site offers are shown, with the one already chosen.
  const accents = offeredChoices(POD_ACCENTS, site.options.accents, value);

  return (
    <fieldset>
      <legend className={LABEL}>Accent</legend>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {allowInherit ? (
          <button
            id={`${idPrefix}-inherit`}
            type="button"
            aria-pressed={value === null}
            onClick={() => onChange(null)}
            className={cn(
              "border-2 border-border p-2 text-left hover:border-foreground",
              value === null && cn(ACCENT_BORDER, "border-2"),
            )}
          >
            <AccentSwatch look={podLook} />
            <span className={cn("mt-1 block text-[13px] font-bold uppercase tracking-[0.06em]", value === null ? ACCENT_TEXT : "text-ink-soft")}>
              Use the pod&rsquo;s
            </span>
          </button>
        ) : null}
        {accents.map((accent) => {
          const look = ACCENT_APPEARANCE[accent];
          const selected = value === accent;
          return (
            <button
              key={accent}
              id={`${idPrefix}-${accent}`}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(accent)}
              className={cn(
                "border-2 border-border p-2 text-left hover:border-foreground",
                selected && cn(ACCENT_BORDER, "border-2"),
              )}
            >
              <AccentSwatch look={look} />
              <span className={cn("mt-1 block text-[13px] font-bold uppercase tracking-[0.06em]", selected ? ACCENT_TEXT : "text-ink-soft")}>
                {look.label}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[13px] leading-snug text-ink-faint">
        {note ?? "The accent colors the first-place rank, the section headings and the main action."}
      </p>
    </fieldset>
  );
}

type PatternPickerProps = {
  value: PodPattern;
  accent: PodAccent;
  onChange: (pattern: PodPattern) => void;
};

/** Four square background choices, each drawn with its own pattern and the current accent. */
export function PatternPicker({ value, accent, onChange }: PatternPickerProps) {
  const { site } = useSite();
  // Only the backgrounds the site offers are shown, with the one already chosen.
  const patterns = offeredChoices(POD_PATTERNS, site.options.patterns, value);

  return (
    <fieldset>
      <legend className={LABEL}>Background</legend>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {patterns.map((pattern) => {
          const selected = value === pattern;
          return (
            <button
              key={pattern}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(pattern)}
              className={cn(
                "border-2 border-border p-2 text-left hover:border-foreground",
                selected && cn(ACCENT_BORDER, "border-2"),
              )}
            >
              <span
                aria-hidden="true"
                className="block h-12 w-full border border-border bg-background"
                style={{ ...accentStyle(accent), ...patternStyle(pattern) }}
              />
              <span className={cn("mt-1 block text-[13px] font-bold uppercase tracking-[0.06em]", selected ? ACCENT_TEXT : "text-ink-soft")}>
                {PATTERN_LABELS[pattern]}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[13px] leading-snug text-ink-faint">
        The grid, scanlines or stars sit behind the page at a strength that keeps text readable.
      </p>
    </fieldset>
  );
}
