import type { CSSProperties, ReactNode } from "react";

import { PixelTooltip } from "@/components/pixel-tooltip";
import { CellBar } from "@/components/rate-bar";
import { cn } from "@/lib/utils";
import type { NightTally } from "@shared/stats";

const CELLS = 10;

/** How many of ten cells a rate fills, counted whole, as every rate bar in the app counts them. */
function cellsOf(rate: number): number {
  return Math.min(CELLS, Math.max(0, Math.floor(rate * CELLS + 1e-6)));
}

type OutlinedCellsProps = {
  /** The win rate from 0 to 1, drawn as ten whole cells. */
  value: number;
  /**
   * The same rate over every season. It is drawn as an outline around the
   * cells, so a season's rate is read against it. Left out over every season,
   * which has nothing to stand against.
   */
  reference?: number | null;
  className?: string;
};

/**
 * A win rate as ten whole cells, with the outline of another rate around
 * them: where the same figure stands over every season. A filled row that
 * reaches past its outline rose; one that stops short of it fell. The exact
 * percentages sit beside it in words.
 */
export function OutlinedCells({ value, reference, className }: OutlinedCellsProps) {
  const outline = reference === undefined || reference === null ? 0 : cellsOf(reference);

  return (
    <span className={cn("relative inline-flex h-3 items-center md:h-3.5", className)}>
      {outline > 0 ? (
        // The outline spans whole cells: one pitch per cell, less the last gap, plus its own two borders.
        // It is drawn over the cells, so its end still shows beside a fill that reaches past it.
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-0.5 -top-0.5 left-0 z-10 w-[calc(var(--outline)*7px+3px)] border-2 border-ink-soft md:w-[calc(var(--outline)*10px+2px)]"
          style={{ "--outline": outline } as CSSProperties}
        />
      ) : null}
      <CellBar filled={cellsOf(value)} className="relative" />
    </span>
  );
}

/** A column chart's height in pixels: a whole number of cells. */
const CHART_HEIGHT = 112;

/** A figure's height in the chart, in whole cells, and never less than one cell when there is anything to show. */
export function columnHeight(value: number, max: number): number {
  if (value <= 0 || max <= 0) return 0;
  return Math.max(2, Math.round((value / max) * (CHART_HEIGHT / 2)) * 2);
}

export type ColumnEntry = {
  key: string;
  /** What the column stands for, read by a screen reader and named on its card. */
  name: string;
  /** The word under the column. */
  label: ReactNode;
  /** What the column's card says beyond its name. */
  detail?: ReactNode;
  value: number;
  /** The same figure over every season, drawn as an outline the column stands inside. */
  reference?: number | null;
  /** True fills the column in gold: the one the board calls out. */
  highlight?: boolean;
};

type CellColumnsProps = {
  entries: readonly ColumnEntry[];
  /** What a screen reader calls the chart, such as "Games by the turn they ended on". */
  label: string;
  className?: string;
};

/**
 * Figures as columns of whole cells, side by side in a fixed order: the
 * games that ended on each turn, or were played at each bracket. The season
 * on show fills a column; where every season stands is outlined behind it.
 * Hovering, focusing or tapping a column opens its card with the figures.
 */
export function CellColumns({ entries, label, className }: CellColumnsProps) {
  const max = Math.max(0, ...entries.flatMap((entry) => [entry.value, entry.reference ?? 0]));

  return (
    <ul aria-label={label} className={cn("grid auto-cols-fr grid-flow-col items-end", className)}>
      {entries.map((entry, index) => {
        const height = columnHeight(entry.value, max);
        const reference = entry.reference == null ? 0 : columnHeight(entry.reference, max);
        return (
          <li key={entry.key} className="min-w-0">
            <PixelTooltip
              label={entry.name}
              content={
                <>
                  <span className="font-bold">{entry.name}</span>
                  {entry.detail ? <span className="block">{entry.detail}</span> : null}
                </>
              }
              // A card near the right edge opens leftwards, so it stays inside the window.
              cardClassName={index >= entries.length - 2 ? "left-auto right-0" : undefined}
              className="block w-full"
            >
              <button
                type="button"
                aria-label={entry.name}
                className="group flex h-full w-full flex-col items-center justify-end gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
              >
                <span className="relative flex h-28 w-full items-end justify-center border-b-2 border-border">
                  {reference > height ? (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 w-4 border-2 border-ink-soft"
                      style={{ height: reference - 2 }}
                    />
                  ) : null}
                  {height > 0 ? (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "relative w-4 bg-ink-soft group-hover:bg-foreground group-focus-visible:bg-foreground",
                        entry.highlight && "bg-gold group-hover:bg-gold group-focus-visible:bg-gold",
                      )}
                      style={{ height }}
                    />
                  ) : null}
                </span>
                <span className="w-full text-center text-[13px] leading-tight text-ink-faint">{entry.label}</span>
              </button>
            </PixelTooltip>
          </li>
        );
      })}
    </ul>
  );
}

type NightsStripProps = {
  /** Every night of play, in date order. */
  nights: readonly NightTally[];
  className?: string;
};

/**
 * The nights of the season on show as one strip: a column for each night, as
 * tall as the turns played at its tables. The busiest nights stand in gold.
 * It is a picture of when the pod plays, read at a glance; the nights it
 * calls out are named in words beside it, so the strip itself is decoration.
 */
export function NightsStrip({ nights, className }: NightsStripProps) {
  const max = Math.max(0, ...nights.map((night) => night.turns));

  return (
    <div aria-hidden="true" className={cn("flex h-28 items-end justify-between gap-0.5 border-b-2 border-border", className)}>
      {nights.map((night) => (
        <span
          key={night.playedOn}
          // A column is one cell wide at most, and narrows only when the nights no longer fit side by side.
          className={cn("min-w-0 max-w-4 flex-1 bg-ink-soft", night.turns > 0 && night.turns === max && "bg-gold")}
          style={{ height: night.turns > 0 ? columnHeight(night.turns, max) : 2 }}
        />
      ))}
    </div>
  );
}
