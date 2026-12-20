import { useEffect, useRef, useState } from "react";

import { PixelSelect, type PixelSelectOption } from "@/components/pixel-select";
import { Button } from "@/components/ui/button";
import {
  GAME_SORT_LABELS,
  EVERY_SEASON_LABEL,
  hasHistoryChoices,
  historySeasonFromScope,
  historySeasonId,
  type HistoryChoices,
} from "@/lib/game-history-view";
import { ONE_SIDEDNESS_LABELS } from "@/lib/pod-view";
import { cn } from "@/lib/utils";
import { ALL_SEASONS, LIMITS, type CommanderCard, type PlayerSummary } from "@shared/api";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FIELD =
  "h-11 w-full border-2 border-border bg-background px-2 text-base text-foreground placeholder:text-ink-faint focus-visible:border-foreground md:h-10";

/** The choices the Filters panel holds, and so the number beside its button. */
export function activeFilterCount(choices: HistoryChoices): number {
  return [
    choices.playerId !== null,
    choices.winnerId !== null,
    choices.winnerCommanderId !== null,
    choices.commanderId !== null,
    choices.minTurn !== null,
    choices.maxTurn !== null,
    choices.minOneSidedness !== null,
    choices.maxOneSidedness !== null,
  ].filter(Boolean).length;
}

/** One step of a turn box: empty stays empty on minus, and plus starts at the floor. */
export function stepTurn(current: number | null, delta: 1 | -1): number | null {
  if (delta === 1) return Math.min(LIMITS.turnCountMax, (current ?? LIMITS.turnCountMin - 1) + 1);
  if (current === null) return null;
  const next = current - 1;
  return next < LIMITS.turnCountMin ? null : next;
}

function parseTurn(raw: string): number | null {
  if (raw.trim() === "") return null;
  const value = Number(raw);
  if (!Number.isInteger(value)) return null;
  return Math.min(LIMITS.turnCountMax, Math.max(LIMITS.turnCountMin, value));
}

/** A number box with square minus and plus buttons. */
function TurnField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
}) {
  const stepButton =
    "flex h-11 w-10 shrink-0 items-center justify-center border-2 border-border bg-background text-base text-foreground hover:border-foreground focus-visible:border-foreground md:h-10";

  return (
    <div>
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <div className="mt-1 flex items-stretch">
        <button
          type="button"
          aria-label={`One fewer turn for ${label.toLowerCase()}`}
          className={cn(stepButton, "border-r-0")}
          onClick={() => onChange(stepTurn(value, -1))}
        >
          <span aria-hidden="true" className="relative block h-3 w-3">
            <span className="absolute left-0 top-1/2 h-[2px] w-3 -translate-y-px bg-current" />
          </span>
        </button>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={LIMITS.turnCountMin}
          max={LIMITS.turnCountMax}
          value={value ?? ""}
          placeholder="Any"
          onChange={(event) => onChange(parseTurn(event.target.value))}
          className={cn(FIELD, "min-w-0 flex-1 border-x-0 text-center")}
        />
        <button
          type="button"
          aria-label={`One more turn for ${label.toLowerCase()}`}
          className={cn(stepButton, "border-l-0")}
          onClick={() => onChange(stepTurn(value, 1))}
        >
          <span aria-hidden="true" className="relative block h-3 w-3">
            <span className="absolute left-0 top-1/2 h-[2px] w-3 -translate-y-px bg-current" />
            <span className="absolute left-1/2 top-0 h-3 w-[2px] -translate-x-px bg-current" />
          </span>
        </button>
      </div>
    </div>
  );
}

/** The one-sidedness scale as choices: "3 · Clear win", after "Any". */
const ONE_SIDEDNESS_OPTIONS: PixelSelectOption[] = [
  { value: "", label: "Any" },
  ...Object.entries(ONE_SIDEDNESS_LABELS).map(([value, label]) => ({ value, label: `${value} · ${label}` })),
];

/** The address value of the history's season picker: the page's season is the empty choice. */
function seasonPickerValue(choices: HistoryChoices, pageSeasonId: string): string {
  const shown = historySeasonId(choices, pageSeasonId);
  if (shown === null) return "all";
  return shown === pageSeasonId ? "" : shown;
}

type GameHistoryControlsProps = {
  choices: HistoryChoices;
  onChange: (patch: Partial<HistoryChoices>) => void;
  onClear: () => void;
  /** Every season the history can show, newest first. Fewer than two hides the season picker. */
  seasons: readonly PixelSelectOption[];
  /** The season the rest of the page shows, which the history follows until another is picked. */
  pageSeasonId: string;
  players: readonly PlayerSummary[];
  /** Every commander the pod's games have used, for the two commander filters. */
  commanders: readonly CommanderCard[];
};

/**
 * The game history's controls in one row: search, season, sort and a Filters
 * button that opens the rest. Every choice lives in the page's address.
 */
export function GameHistoryControls({
  choices,
  onChange,
  onClear,
  seasons,
  pageSeasonId,
  players,
  commanders,
}: GameHistoryControlsProps) {
  const filterCount = activeFilterCount(choices);
  const [panelOpen, setPanelOpen] = useState(filterCount > 0);
  const previousCount = useRef(filterCount);
  const searchRef = useRef<HTMLInputElement>(null);

  // A filter switched on from elsewhere, such as a player preview, opens the panel.
  useEffect(() => {
    if (filterCount > previousCount.current) setPanelOpen(true);
    previousCount.current = filterCount;
  }, [filterCount]);

  // "/" moves to the search field, as on many game screens.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) return;
      event.preventDefault();
      searchRef.current?.focus();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const cleared = !hasHistoryChoices(choices);

  // The page's season comes first, then the pod's other seasons, then every season at once.
  // A page on All time already shows every season, so it gets no separate choice here.
  const pageSeason = seasons.find((season) => season.value === pageSeasonId);
  const seasonOptions: PixelSelectOption[] = [
    ...(pageSeasonId === ALL_SEASONS ? [] : [{ value: "", label: pageSeason?.label ?? "This season" }]),
    ...seasons
      .filter((season) => season.value !== pageSeasonId)
      .map((season) => ({ value: season.value, label: season.label })),
    { value: "all", label: EVERY_SEASON_LABEL },
  ];
  const seasonIds = seasons.map((season) => season.value);

  const commanderOptions: PixelSelectOption[] = [
    { value: "", label: "Any commander" },
    ...commanders.map((card) => ({ value: card.id, label: card.name })),
  ];

  return (
    <div className="mt-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
        <div className="min-w-0 sm:basis-full sm:max-w-[28rem] lg:basis-auto lg:flex-1">
          <label htmlFor="history-search" className={LABEL}>
            Search games
          </label>
          <input
            ref={searchRef}
            id="history-search"
            type="search"
            value={choices.query}
            maxLength={LIMITS.gameSearch}
            onChange={(event) => onChange({ query: event.target.value })}
            placeholder="A player, a commander, a story, a note"
            aria-keyshortcuts="/"
            className={cn(FIELD, "mt-1")}
          />
        </div>

        {seasons.length > 1 ? (
          <PixelSelect
            id="history-season"
            label="Season"
            className="sm:w-44"
            value={seasonPickerValue(choices, pageSeasonId)}
            onChange={(value) => onChange({ season: historySeasonFromScope(value, seasonIds) })}
            options={seasonOptions}
          />
        ) : null}

        <PixelSelect
          id="history-sort"
          label="Sort"
          className="sm:w-44"
          value={choices.sort}
          onChange={(value) => onChange({ sort: value as HistoryChoices["sort"] })}
          options={Object.entries(GAME_SORT_LABELS).map(([value, label]) => ({ value, label }))}
        />

        <Button
          type="button"
          variant="pixel-outline"
          size="lg"
          className="h-11 px-3 md:h-10"
          aria-expanded={panelOpen}
          aria-controls="history-filters"
          onClick={() => setPanelOpen((current) => !current)}
        >
          Filters{filterCount > 0 ? ` · ${filterCount}` : ""}
        </Button>
      </div>

      {panelOpen ? (
        <div id="history-filters" className="mt-2 border-2 border-border bg-background p-3 md:p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <PixelSelect
              id="history-winner"
              label="Winner"
              value={choices.winnerId ?? ""}
              onChange={(value) => onChange({ winnerId: value || null })}
              options={[
                { value: "", label: "Any winner" },
                ...players.map((player) => ({ value: player.id, label: player.name })),
              ]}
            />

            <PixelSelect
              id="history-player"
              label="Player"
              value={choices.playerId ?? ""}
              onChange={(value) => onChange({ playerId: value || null })}
              options={[
                { value: "", label: "Any player" },
                ...players.map((player) => ({ value: player.id, label: player.name })),
              ]}
            />

            <TurnField
              id="history-min-turn"
              label="Min turns"
              value={choices.minTurn}
              onChange={(value) => onChange({ minTurn: value })}
            />

            <TurnField
              id="history-max-turn"
              label="Max turns"
              value={choices.maxTurn}
              onChange={(value) => onChange({ maxTurn: value })}
            />

            <PixelSelect
              id="history-winner-commander"
              label="Winning commander"
              value={choices.winnerCommanderId ?? ""}
              onChange={(value) => onChange({ winnerCommanderId: value || null })}
              options={commanderOptions}
            />

            <PixelSelect
              id="history-commander"
              label="Commander"
              value={choices.commanderId ?? ""}
              onChange={(value) => onChange({ commanderId: value || null })}
              options={commanderOptions}
            />

            <PixelSelect
              id="history-min-one-sidedness"
              label="One-sidedness from"
              value={choices.minOneSidedness === null ? "" : String(choices.minOneSidedness)}
              onChange={(value) => onChange({ minOneSidedness: value ? Number(value) : null })}
              options={ONE_SIDEDNESS_OPTIONS}
            />

            <PixelSelect
              id="history-max-one-sidedness"
              label="One-sidedness to"
              value={choices.maxOneSidedness === null ? "" : String(choices.maxOneSidedness)}
              onChange={(value) => onChange({ maxOneSidedness: value ? Number(value) : null })}
              options={ONE_SIDEDNESS_OPTIONS}
            />
          </div>

          <div className="mt-3 border-t-2 border-border pt-3">
            <Button
              type="button"
              variant="pixel-outline"
              size="lg"
              className="h-11 px-3 md:h-10"
              onClick={onClear}
              disabled={cleared}
            >
              Clear all
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
