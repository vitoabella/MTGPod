import { Link } from "react-router";

import { TierTag } from "@/components/pod-board";
import { CellBar } from "@/components/rate-bar";
import { Button } from "@/components/ui/button";
import type { LeaderboardEntry } from "@shared/api";
import { podTierByNumber, podTierLabel, podTierProgress } from "@shared/pod-tier";

import { LEADERBOARD_MIN_GAMES, placeInTier } from "@/lib/leaderboard-view";
import { ordinal } from "@/lib/pod-record-view";
import { podPath } from "@/lib/pod-view";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";

type YourPodStripProps = {
  /** The account's pod on the board in the scope on show, or null when none of its pods is on it. */
  entry: LeaderboardEntry | null;
  /** Every pod on the board in the scope on show, which is what the place in a tier is counted against. */
  board: readonly LeaderboardEntry[];
  /** The names of the account's pods that are not on the board. */
  unrankedNames: readonly string[];
};

/**
 * The account's own pod at the top of the board: its name, its tier, its place
 * among the pods of that tier and its place on the whole board, with how many
 * points remain to the next tier. It stays put while the tier under it
 * changes, so the account always knows where its pod stands.
 */
export function YourPodStrip({ entry, board, unrankedNames }: YourPodStripProps) {
  if (!entry) {
    const names = unrankedNames.join(", ");
    return (
      <section aria-labelledby="your-pod-heading" className="mt-6 border-2 border-foreground p-4">
        <h2 id="your-pod-heading" className={LABEL}>
          Your pod
        </h2>
        <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">
          {names
            ? `${names} ${unrankedNames.length === 1 ? "is" : "are"} not on the board yet.`
            : "You have no pod yet."}{" "}
          A pod enters the board from its {LEADERBOARD_MIN_GAMES}th recorded game.
        </p>
      </section>
    );
  }

  const progress = podTierProgress(entry.points);
  const inTier = placeInTier(board, entry.pod.slug);

  return (
    <section aria-labelledby="your-pod-heading" className="mt-6 border-2 border-foreground p-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h2 id="your-pod-heading" className={LABEL}>
            Your pod
          </h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-2">
            <Link
              to={podPath(entry.pod.slug)}
              className="break-words font-display text-3xl leading-none hover:underline hover:underline-offset-4 md:text-4xl"
            >
              {entry.pod.name}
            </Link>
            <TierTag tier={progress.tier} />
          </div>
          <p className="mt-2 text-[15px] leading-snug text-ink-soft">
            {inTier
              ? `${ordinal(inTier.rank)} of ${inTier.of} in ${podTierLabel(progress.tier)}`
              : podTierLabel(progress.tier)}
            {" · "}
            {ordinal(entry.rank)} of {board.length} overall · {entry.points.toLocaleString("en-US")} pod points
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <CellBar filled={progress.cells} />
            <span className="text-[15px] leading-snug text-ink-soft">
              {progress.next && progress.toNext !== null
                ? `${progress.toNext.toLocaleString("en-US")} ${progress.toNext === 1 ? "point" : "points"} to ${podTierLabel(progress.next)}`
                : `${podTierByNumber(progress.tier.tier).title} is the top tier`}
            </span>
          </div>
        </div>
        <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" asChild>
          <Link to={podPath(entry.pod.slug)}>Open pod</Link>
        </Button>
      </div>
    </section>
  );
}
