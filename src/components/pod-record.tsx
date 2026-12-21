import type { ReactNode } from "react";
import { Link } from "react-router";

import { Glyph } from "@/components/pixel-glyph";
import { PlayerFace } from "@/components/player-face";
import { PlayerName } from "@/components/player-preview";
import { PixelTooltip } from "@/components/pixel-tooltip";
import { SectionHeading } from "@/components/section-heading";
import type { GlyphName } from "@/lib/pixel/glyphs";
import { resolveAccent } from "@/lib/pod-skin";
import {
  averageBracketLine,
  firstSeasonLine,
  formatAverageBracket,
  longestRunText,
  mostWinsLine,
  podPlaceCell,
  topWinRateText,
} from "@/lib/pod-record-view";
import { formatTrophyPoints } from "@/lib/trophy-view";
import { cn } from "@/lib/utils";
import type { PlayerSummary, PodAccent } from "@shared/api";
import type { PodOverview } from "@shared/stats";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const NUMERAL = "font-display text-5xl leading-none";
const LINE = "mt-1.5 text-[15px] leading-snug text-ink-soft";

/**
 * The span the record covers. Over every season its Seasons cell counts them
 * and names the first; over one season the cell says which season of the pod's
 * own history it is.
 */
export type PodRecordPeriod =
  | { kind: "all" }
  | { kind: "season"; label: string; number: number | null };

type PodRecordProps = {
  overview: PodOverview;
  players: readonly PlayerSummary[];
  /** The pod's accent, worn by a portrait of a player who has chosen none of their own. */
  podAccent: PodAccent;
  /** The pod's place among pods for the period on show, or null when it is not on the board. */
  place: { rank: number; pods: number } | null;
  /** Where the place answer stands, so the cell never invents or denies a place. */
  placeStatus: "loading" | "ready" | "error";
  /** The period the figures cover: every season, or the season the page shows. */
  period?: PodRecordPeriod;
  /** Where the detailed statistics page lives. */
  statsHref: string;
};

function playerOf(players: readonly PlayerSummary[], playerId: string | null | undefined): PlayerSummary | null {
  if (!playerId) return null;
  return players.find((player) => player.id === playerId) ?? null;
}

/** A player's portrait beside their name, which opens their preview. */
function NamedPlayer({ player, podAccent }: { player: PlayerSummary | null; podAccent: PodAccent }) {
  if (!player) return null;
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <PlayerFace player={player} accent={resolveAccent(player.accent, podAccent)} />
      <PlayerName playerId={player.id} face={false} className="text-[15px] font-bold uppercase tracking-wide" />
    </span>
  );
}

/** What opens a cell: its picture and its name. */
function CellLabel({ children }: { children: ReactNode }) {
  return <p className={cn(LABEL, "flex min-h-6 items-center")}>{children}</p>;
}

function Cell({
  glyph,
  label,
  value,
  line,
  screenText,
}: {
  /** A pixel glyph that stands for the cell, beside its numeral. */
  glyph?: GlyphName;
  label: string;
  value: ReactNode;
  line?: ReactNode;
  /** A longer figure for a screen reader when the numeral alone would not read well. */
  screenText?: string;
}) {
  return (
    <div className="bg-background px-3 py-3">
      <CellLabel>{label}</CellLabel>
      <div className="mt-1 flex items-end justify-between gap-2">
        <p className={NUMERAL} aria-hidden={screenText ? true : undefined}>
          {value}
        </p>
        {glyph ? (
          <span className="pb-0.5">
            <Glyph name={glyph} />
          </span>
        ) : null}
      </div>
      {screenText ? <span className="sr-only">{screenText}</span> : null}
      {line ? <div className={LINE}>{line}</div> : null}
    </div>
  );
}

/** One of the two small plaques under the record. */
function Plaque({
  glyph,
  label,
  explanation,
  children,
}: {
  glyph: GlyphName;
  label: string;
  explanation: string;
  children: ReactNode;
}) {
  return (
    <div className="bg-background px-3 py-2.5">
      <div className="flex items-center gap-2">
        <Glyph name={glyph} />
        <PixelTooltip
          label={label}
          content={explanation}
          children={<button type="button" className={cn(LABEL, "cursor-help text-left hover:text-foreground")}>{label}</button>}
        />
      </div>
      <div className="mt-1.5 min-w-0 text-[15px] leading-snug">{children}</div>
    </div>
  );
}

/**
 * The pod record: a band of numbers for the period on show, each opened by a
 * pixel glyph or a player's portrait, two small plaques under it and a quiet
 * way to the detailed statistics.
 */
export function PodRecord({
  overview,
  players,
  podAccent,
  place,
  placeStatus,
  period = { kind: "all" },
  statsHref,
}: PodRecordProps) {
  const average = formatAverageBracket(overview.averageBracket);
  const seasonsLine = firstSeasonLine(overview.firstSeason);
  const mostWinsPlayer = playerOf(players, overview.mostWins?.playerId);
  const ratePlayer = playerOf(players, overview.topWinRate?.playerId);
  const runPlayer = playerOf(players, overview.longestRun?.playerId);

  const board =
    placeStatus === "ready"
      ? podPlaceCell(place)
      : {
          percent: null,
          line: placeStatus === "loading" ? "Reading the board…" : "Place unavailable right now",
        };

  // Over one season the Seasons cell says which season of the pod's own history it is.
  const seasons =
    period.kind === "all"
      ? { label: "Seasons", value: String(overview.seasons), line: seasonsLine }
      : {
          label: "Season",
          value: period.number === null ? "—" : String(period.number),
          line: period.label,
        };

  return (
    <section aria-labelledby="pod-record-heading">
      <SectionHeading
        bar
        id="pod-record-heading"
        as="h2"
        size="h3"
        emblem="star"
        actions={
          <Link
            to={statsHref}
            className="text-[13px] font-bold uppercase tracking-[0.08em] underline underline-offset-4 hover:no-underline"
          >
            More statistics
          </Link>
        }
      >
        Pod record
        {period.kind === "season" ? <span className="sr-only">, {period.label}</span> : null}
      </SectionHeading>

      <div className="grid grid-cols-2 gap-0.5 bg-border md:grid-cols-3 lg:grid-cols-6">
        <Cell
          glyph="the-99"
          label="Games"
          value={String(overview.games)}
          line={`${overview.gameNights} ${overview.gameNights === 1 ? "game night" : "game nights"}`}
        />
        <Cell
          glyph="winner"
          label="Trophies"
          value={String(overview.trophies)}
          line={
            period.kind === "season" && period.number === 0
              ? "Season 0 earns no trophies or points"
              : `${formatTrophyPoints(overview.podPoints)} pod points`
          }
        />
        <Cell
          glyph="bracket"
          label="Average bracket"
          value={average ?? "—"}
          screenText={average ? `Average bracket ${average}` : "Average bracket not recorded yet"}
          line={averageBracketLine(overview.bracketGames)}
        />
        <Cell glyph="seasons" label={seasons.label} value={seasons.value} line={seasons.line} />
        <div className="bg-background px-3 py-3">
          <CellLabel>Most wins</CellLabel>
          <p className="mt-1 flex items-end gap-2">
            <span className="font-display text-5xl leading-none">{overview.mostWins ? String(overview.mostWins.wins) : "—"}</span>
            {mostWinsPlayer && overview.mostWins ? (
              <span className="pb-0.5">
                <NamedPlayer player={mostWinsPlayer} podAccent={podAccent} />
              </span>
            ) : null}
          </p>
          {overview.mostWins ? <div className={LINE}>{mostWinsLine(overview.mostWins)}</div> : null}
        </div>
        <Cell
          glyph="podium"
          label="Among pods"
          value={
            board.percent === null ? (
              "—"
            ) : (
              <>
                <span className="mr-1.5 font-body text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft">Top</span>
                {board.percent}%
              </>
            )
          }
          screenText={board.percent === null ? undefined : `Top ${board.percent} percent of pods`}
          line={board.line}
        />
      </div>

      <div className="mt-0.5 grid gap-0.5 bg-border sm:grid-cols-2">
        <Plaque
          glyph="target"
          label="Top win rate"
          explanation="The best win rate in the pod among players with at least 10 games."
        >
          {ratePlayer && overview.topWinRate ? (
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <NamedPlayer player={ratePlayer} podAccent={podAccent} />
              <span>{Math.round(overview.topWinRate.rate * 100)}%</span>
            </p>
          ) : (
            <p>{topWinRateText(null, null)}</p>
          )}
        </Plaque>
        <Plaque
          glyph="on-a-roll"
          label="Longest streak"
          explanation="The longest run of wins in a row, counting only the games a player sat down for."
        >
          {runPlayer && overview.longestRun ? (
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <NamedPlayer player={runPlayer} podAccent={podAccent} />
              <span>{overview.longestRun.wins} in a row</span>
            </p>
          ) : (
            <p>{longestRunText(null, null)}</p>
          )}
        </Plaque>
      </div>
    </section>
  );
}
