import { FLAVOR_TAGS, LIMITS, type PlayerSummary } from "@shared/api";
import { Button } from "@/components/ui/button";
import {
  GAME_SORT_LABELS,
  hasHistoryChoices,
  type HistoryChoices,
} from "@/lib/game-history-view";
import { cn } from "@/lib/utils";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FIELD =
  "h-11 w-full border-2 border-border bg-background px-2 text-base text-foreground placeholder:text-ink-faint focus-visible:border-foreground md:h-10";

type GameHistoryControlsProps = {
  choices: HistoryChoices;
  onChange: (patch: Partial<HistoryChoices>) => void;
  onClear: () => void;
  seasonLabel: string;
  /** Null while the API is still reading the games. */
  resultCount: number | null;
  canRecord: boolean;
  exporting?: boolean;
  exportError?: string | null;
  exportNotice?: string | null;
  onExport?: () => void;
  players: readonly PlayerSummary[];
};

function turnValue(raw: string): number | null {
  if (raw.trim() === "") return null;
  const value = Number(raw);
  if (!Number.isInteger(value)) return null;
  return Math.min(LIMITS.turnCountMax, Math.max(LIMITS.turnCountMin, value));
}

/** Search, filters and sort for the game history, over the shared rules. */
export function GameHistoryControls({
  choices,
  onChange,
  onClear,
  seasonLabel,
  resultCount,
  canRecord,
  exporting = false,
  exportError = null,
  exportNotice = null,
  onExport,
  players,
}: GameHistoryControlsProps) {
  const cleared = !hasHistoryChoices(choices);

  return (
    <div className="mt-4 border-2 border-border p-3 md:p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <label htmlFor="history-search" className={LABEL}>
            Search the games
          </label>
          <input
            id="history-search"
            type="search"
            value={choices.query}
            maxLength={LIMITS.gameSearch}
            onChange={(event) => onChange({ query: event.target.value })}
            placeholder="A player, a commander, a tag, a story, a note"
            className={cn(FIELD, "mt-1")}
          />
        </div>

        <p role="status" className="min-h-11 text-[15px] leading-snug text-ink-soft sm:w-44 sm:text-right">
          {resultCount === null
            ? "Reading games…"
            : resultCount === 1
              ? "1 game matches"
              : `${resultCount} games match`}
        </p>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label htmlFor="history-player" className={LABEL}>
            Player
          </label>
          <select
            id="history-player"
            value={choices.playerId ?? ""}
            onChange={(event) => onChange({ playerId: event.target.value || null })}
            className={cn(FIELD, "mt-1")}
          >
            <option value="">Every player</option>
            {players.map((player) => (
              <option key={player.id} value={player.id}>
                {player.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="history-flavor" className={LABEL}>
            Flavor
          </label>
          <select
            id="history-flavor"
            value={choices.flavor ?? ""}
            onChange={(event) =>
              onChange({ flavor: event.target.value ? (event.target.value as HistoryChoices["flavor"]) : null })
            }
            className={cn(FIELD, "mt-1")}
          >
            <option value="">Every flavor</option>
            {FLAVOR_TAGS.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="history-season" className={LABEL}>
            Seasons
          </label>
          <select
            id="history-season"
            value={choices.allSeasons ? "all" : "season"}
            onChange={(event) => onChange({ allSeasons: event.target.value === "all" })}
            className={cn(FIELD, "mt-1")}
          >
            <option value="season">{seasonLabel || "The season shown"}</option>
            <option value="all">Every season</option>
          </select>
        </div>

        <div>
          <label htmlFor="history-min-turn" className={LABEL}>
            Least turns
          </label>
          <input
            id="history-min-turn"
            type="number"
            inputMode="numeric"
            min={LIMITS.turnCountMin}
            max={LIMITS.turnCountMax}
            value={choices.minTurn ?? ""}
            onChange={(event) => onChange({ minTurn: turnValue(event.target.value) })}
            className={cn(FIELD, "mt-1")}
          />
        </div>

        <div>
          <label htmlFor="history-max-turn" className={LABEL}>
            Most turns
          </label>
          <input
            id="history-max-turn"
            type="number"
            inputMode="numeric"
            min={LIMITS.turnCountMin}
            max={LIMITS.turnCountMax}
            value={choices.maxTurn ?? ""}
            onChange={(event) => onChange({ maxTurn: turnValue(event.target.value) })}
            className={cn(FIELD, "mt-1")}
          />
        </div>

        <div>
          <label htmlFor="history-sort" className={LABEL}>
            Sort
          </label>
          <select
            id="history-sort"
            value={choices.sort}
            onChange={(event) => onChange({ sort: event.target.value as HistoryChoices["sort"] })}
            className={cn(FIELD, "mt-1")}
          >
            {Object.entries(GAME_SORT_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t-2 border-border pt-3">
        {!cleared ? (
          <Button variant="pixel-outline" size="lg" className="h-11 px-3 md:h-10" onClick={onClear}>
            Clear all
          </Button>
        ) : null}
        {canRecord && onExport ? (
          <Button
            variant="pixel-outline"
            size="lg"
            className="h-11 px-3 md:h-10"
            onClick={onExport}
            disabled={exporting}
            title="Every game in this pod, not only the ones shown"
          >
            {exporting ? "Exporting…" : "Export CSV"}
          </Button>
        ) : null}
        {exportNotice ? (
          <span role="status" className="text-[13px] text-ink-faint">
            {exportNotice}
          </span>
        ) : null}
      </div>

      {exportError ? (
        <p role="alert" className="mt-2 border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive">
          {exportError}
        </p>
      ) : null}
    </div>
  );
}
