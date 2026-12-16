import { useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";

import { cn } from "@/lib/utils";

/** The bar slider's thumb edge in pixels, as `.pixel-range` draws it in index.css. */
const THUMB = 16;

/** The keys that move a slider. Only these record the value an untouched slider rests on. */
const SLIDER_KEYS = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Home",
  "End",
  "PageUp",
  "PageDown",
]);

/** A named whole stop under a slider, such as one of the five brackets. */
export type SliderMark = {
  /** The value the stop sits at. */
  at: number;
  /** Its short name, shown on every screen. */
  label: string;
  /** Its longer name, shown where there is room. */
  wideLabel?: string;
};

/** Where the thumb's centre sits for a value, as a share of the thumb's travel. */
function travel(value: number, min: number, max: number): number {
  return max === min ? 0 : (value - min) / (max - min);
}

/** The left edge of a mark whose centre must sit under the thumb at that value. */
function markStyle(value: number, min: number, max: number): CSSProperties {
  return { left: `calc(${THUMB / 2}px + (100% - ${THUMB}px) * ${travel(value, min, max)})` };
}

type SliderProps = {
  id: string;
  /** The chosen value as text, or "" while nothing is recorded. */
  value: string;
  /** Where the thumb rests while nothing is recorded. */
  restingValue: number;
  min: number;
  max: number;
  onChange: (value: string) => void;
  /** The chosen value in words for a screen reader, such as "2.7, High Battlecruiser". */
  valueText?: string;
  invalid?: boolean;
  describedBy?: string;
};

/** What a screen reader says for the value: the words given, the number, or that nothing is recorded. */
function valueTextOf(recorded: boolean, current: number, valueText?: string): string {
  if (!recorded) return "Not recorded";
  return valueText ?? String(current);
}

/**
 * The first touch on an unrecorded slider records the value it rests on, even
 * when that touch leaves the thumb exactly where it was.
 */
function useRestingRecorder(recorded: boolean, resting: number, onChange: (value: string) => void) {
  return {
    onPointerDown: () => {
      if (!recorded) onChange(String(resting));
    },
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
      if (!recorded && SLIDER_KEYS.has(event.key)) onChange(String(resting));
    },
  };
}

type BarSliderProps = SliderProps & {
  step: number;
  /** Whole stops named under the track and notched on it. */
  marks?: readonly SliderMark[];
};

/**
 * A square slider that moves in small steps: a ruled bar that fills with gold
 * up to a cream thumb. Nothing recorded leaves the thumb hollow and the bar
 * empty.
 */
export function BarSlider({
  id,
  value,
  restingValue,
  min,
  max,
  step,
  marks = [],
  onChange,
  valueText,
  invalid = false,
  describedBy,
}: BarSliderProps) {
  const recorded = value !== "";
  const current = recorded ? Number(value) : restingValue;
  // Nothing recorded leaves the bar empty, wherever its hollow thumb rests.
  const fill = recorded ? `${travel(current, min, max) * 100}%` : "0%";
  const recorder = useRestingRecorder(recorded, current, onChange);

  return (
    <div>
      <div className="relative">
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={current}
          data-empty={recorded ? undefined : "true"}
          style={{ "--fill": fill } as CSSProperties}
          className="pixel-range"
          aria-valuetext={valueTextOf(recorded, current, valueText)}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          onChange={(event) => onChange(event.target.value)}
          {...recorder}
        />
        {marks.map((mark) => (
          <span
            key={mark.at}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 h-1.5 w-0.5 -translate-y-1/2 bg-ink-soft"
            style={markStyle(mark.at, min, max)}
          />
        ))}
      </div>
      {marks.length > 0 ? (
        <div className="relative mt-1.5 h-4 text-[13px] leading-4 sm:h-10" aria-hidden="true">
          {marks.map((mark, index) => (
            // Each mark is an anchor at its tick; its number hangs centred on it and its name hangs under that.
            <span key={mark.at} className="absolute top-0" style={markStyle(mark.at, min, max)}>
              <span className="absolute left-0 top-0 -translate-x-1/2 font-bold tracking-[0.08em] text-ink-soft">
                {mark.label}
              </span>
              {mark.wideLabel ? (
                <span
                  className={cn(
                    "absolute left-0 top-4 hidden whitespace-nowrap text-ink-faint sm:block",
                    index === 0 ? "" : index === marks.length - 1 ? "-translate-x-full" : "-translate-x-1/2",
                  )}
                >
                  {mark.wideLabel}
                </span>
              ) : null}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** The gap between two cells in pixels, as the cells are drawn with `gap-0.5`. */
const CELL_GAP = 2;

/** How wide one cell and its gap are, so the invisible thumb can be exactly that wide. */
function usePitch(count: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [pitch, setPitch] = useState(0);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => setPitch((element.getBoundingClientRect().width + CELL_GAP) / count);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [count]);

  return { ref, pitch };
}

type CellSliderProps = SliderProps & {
  /** The text inside each cell, such as its number. */
  cellLabel: (value: number) => string;
};

/**
 * A slider that snaps to whole values, drawn as one cell per value and filled
 * from the left like a row of stars. Nothing recorded leaves every cell empty.
 */
export function CellSlider({
  id,
  value,
  restingValue,
  min,
  max,
  cellLabel,
  onChange,
  valueText,
  invalid = false,
  describedBy,
}: CellSliderProps) {
  const recorded = value !== "";
  const current = recorded ? Number(value) : restingValue;
  const stops = Array.from({ length: max - min + 1 }, (_, index) => min + index);
  const { ref, pitch } = usePitch(stops.length);
  const recorder = useRestingRecorder(recorded, current, onChange);

  return (
    <div ref={ref} className="pixel-cells flex gap-0.5">
      {stops.map((stop) => {
        const filled = recorded && stop <= current;
        return (
          <span
            key={stop}
            aria-hidden="true"
            data-cell={filled ? "filled" : "empty"}
            className={cn(
              "flex h-7 min-w-0 flex-1 items-center justify-center border-2 text-[13px] font-bold leading-none tracking-[0.08em]",
              filled ? "border-gold bg-gold text-background" : "border-border bg-cell text-ink-soft",
            )}
          >
            {cellLabel(stop)}
          </span>
        );
      })}
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={1}
        value={current}
        style={{ "--pitch": `${Math.max(pitch, 1)}px` } as CSSProperties}
        aria-valuetext={valueTextOf(recorded, current, valueText)}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onChange={(event) => onChange(event.target.value)}
        {...recorder}
      />
    </div>
  );
}
