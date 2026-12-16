import { Link } from "react-router";

import { PixelTooltip } from "@/components/pixel-tooltip";
import { SectionHeading } from "@/components/section-heading";
import { ACCENT_TEXT } from "@/lib/pod-skin";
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
import type { PlayerSummary } from "@shared/api";
import { LIMITS } from "@shared/api";
import type { PodOverview } from "@shared/stats";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const NUMERAL = "mt-1 font-display text-5xl leading-none";
const LINE = "mt-1.5 text-[15px] leading-snug text-ink-soft";

type PodRecordProps = {
  overview: PodOverview;
  players: readonly PlayerSummary[];
  /** The pod's place among pods, or null when it is not on the board. */
  place: { rank: number; pods: number } | null;
  /** Where the place answer stands, so the cell never invents or denies a place. */
  placeStatus: "loading" | "ready" | "error";
  /** Where the detailed statistics page lives. */
  statsHref: string;
};

function nameOf(players: readonly PlayerSummary[], playerId: string | null | undefined): string | null {
  if (!playerId) return null;
  return players.find((player) => player.id === playerId)?.name ?? null;
}

function Cell({
  label,
  value,
  line,
  screenText,
}: {
  label: string;
  value: string;
  line?: string | null;
  /** A longer figure for a screen reader when the numeral alone would not read well. */
  screenText?: string;
}) {
  return (
    <div className="bg-background px-3 py-3">
      <p className={LABEL}>{label}</p>
      <p className={NUMERAL} aria-hidden={screenText ? true : undefined}>
        {value}
      </p>
      {screenText ? <span className="sr-only">{screenText}</span> : null}
      {line ? <p className={LINE}>{line}</p> : null}
    </div>
  );
}

/** One of the two small plaques under the record. */
function Plaque({
  label,
  explanation,
  children,
}: {
  label: string;
  explanation: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-background px-3 py-2.5">
      <PixelTooltip
        label={label}
        content={explanation}
        children={
          <button type="button" className={cn(LABEL, "cursor-help text-left hover:text-foreground")}>
            {label}
          </button>
        }
      />
      <div className="mt-1 min-w-0">{children}</div>
    </div>
  );
}

/**
 * The pod record: a full-width band of numbers from every season, two small
 * plaques under it and a quiet way to the detailed statistics.
 */
export function PodRecord({ overview, players, place, placeStatus, statsHref }: PodRecordProps) {
  const average = formatAverageBracket(overview.averageBracket);
  const seasonsLine = firstSeasonLine(overview.firstSeason);
  const mostWinsName = nameOf(players, overview.mostWins?.playerId);
  const rateName = nameOf(players, overview.topWinRate?.playerId);
  const runName = nameOf(players, overview.longestRun?.playerId);

  const board =
    placeStatus === "ready"
      ? podPlaceCell(place, overview.games)
      : overview.games < LIMITS.rankedPodGames
        ? podPlaceCell(null, overview.games)
        : {
            value: "—",
            line: placeStatus === "loading" ? "Reading the board…" : "Place unavailable right now",
          };

  const plaques = [
    {
      label: "Top win rate",
      explanation: `The best win rate in the pod among players with at least 10 games.`,
      body: <p className="text-[15px] leading-snug">{topWinRateText(rateName, overview.topWinRate)}</p>,
    },
    {
      label: "Longest streak",
      explanation: `The longest run of wins in a row, counting only the games a player sat down for.`,
      body: <p className="text-[15px] leading-snug">{longestRunText(runName, overview.longestRun)}</p>,
    },
  ];

  return (
    <section aria-labelledby="pod-record-heading">
      <SectionHeading
        id="pod-record-heading"
        as="h2"
        size="h3"
        actions={
          <Link
            to={statsHref}
            className={cn(
              "text-[13px] font-bold uppercase tracking-[0.08em] underline underline-offset-4 hover:text-foreground",
              ACCENT_TEXT,
            )}
          >
            More statistics
          </Link>
        }
      >
        Pod record
      </SectionHeading>

      <div className="mt-4 grid grid-cols-2 gap-0.5 bg-border md:grid-cols-3 lg:grid-cols-6">
        <Cell
          label="Games"
          value={String(overview.games)}
          line={`${overview.gameNights} ${overview.gameNights === 1 ? "game night" : "game nights"}`}
        />
        <Cell
          label="Trophies"
          value={String(overview.trophies)}
          line={`${formatTrophyPoints(overview.podPoints)} pod points`}
        />
        <Cell
          label="Average bracket"
          value={average ?? "—"}
          screenText={average ? `Average bracket ${average}` : "Average bracket not recorded yet"}
          line={averageBracketLine(overview.bracketGames)}
        />
        <Cell label="Seasons" value={String(overview.seasons)} line={seasonsLine} />
        <Cell
          label="Most wins"
          value={overview.mostWins ? String(overview.mostWins.wins) : "—"}
          line={
            overview.mostWins && mostWinsName
              ? `${mostWinsName} · ${mostWinsLine(overview.mostWins)}`
              : null
          }
        />
        <Cell label="Among pods" value={board.value} line={board.line} />
      </div>

      <div className="mt-0.5 grid gap-0.5 bg-border sm:grid-cols-2">
        {plaques.map((plaque) => (
          <Plaque key={plaque.label} label={plaque.label} explanation={plaque.explanation}>
            {plaque.body}
          </Plaque>
        ))}
      </div>
    </section>
  );
}
