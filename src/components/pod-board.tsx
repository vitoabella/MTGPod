import type { ReactNode } from "react";
import { Link } from "react-router";

import { CellBar } from "@/components/rate-bar";
import type { LeaderboardEntry } from "@shared/api";
import { podTierLabel, podTierProgress, podTierRangeLabel, type PodTier } from "@shared/pod-tier";

import { tierGroups, tierRanks, type TierGroup } from "@/lib/leaderboard-view";
import { ordinal } from "@/lib/pod-record-view";
import { podPath } from "@/lib/pod-view";
import { cn } from "@/lib/utils";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const HEADER = "pb-2 text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const NUMBER = "font-display text-2xl leading-none md:text-3xl";
const POD_LINK = "break-words text-base font-bold uppercase tracking-wide hover:underline hover:underline-offset-4";

/** "60 to Tier 6", or "Top tier": the short line under a row's tier bar. */
function shortProgressText(points: number): string {
  const progress = podTierProgress(points);
  if (!progress.next || progress.toNext === null) return "Top tier";
  return `${progress.toNext.toLocaleString("en-US")} to Tier ${progress.next.tier}`;
}

/** A pod's tier as a small printed tag, the way a player's level is worn: "TIER 5". */
export function TierTag({ tier, className }: { tier: PodTier; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-baseline gap-1 border-2 border-border px-1.5 py-0.5 text-[13px] font-bold uppercase leading-none tracking-[0.08em]",
        className,
      )}
    >
      <span className="sr-only">{podTierLabel(tier)}</span>
      <span aria-hidden="true" className="text-ink-faint">
        Tier
      </span>
      {/* The figure is a score, so it wears the scoreboard face, as the level tag's does. */}
      <span aria-hidden="true" className="font-display text-[15px] leading-none tracking-normal text-foreground">
        {tier.tier}
      </span>
    </span>
  );
}

/** The tier's tag and title, with its bar to the next tier: what the Tier column holds. */
export function TierCell({ points, className }: { points: number; className?: string }) {
  const progress = podTierProgress(points);
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <TierTag tier={progress.tier} />
        <span className="text-[15px] leading-snug text-ink-soft">{progress.tier.title}</span>
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <CellBar filled={progress.cells} />
        <span className="text-[13px] leading-snug text-ink-faint">{shortProgressText(points)}</span>
      </div>
    </div>
  );
}

/** The amber tag a row holds after its pod has just climbed: a held mark, like NEW on a game. */
export function ClimbMark({ text, className }: { text: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 bg-amber px-1.5 py-0.5 text-[13px] font-bold uppercase leading-none tracking-[0.06em] text-background",
        className,
      )}
    >
      <span aria-hidden="true" className="inline-block size-0 border-x-[4px] border-x-transparent border-b-[6px] border-b-current" />
      {text}
    </span>
  );
}

/** The quiet tag that marks the account's own pod. */
function YourPodTag() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 border-2 border-amber px-1.5 py-0.5 text-[13px] font-bold uppercase leading-none tracking-[0.06em] text-amber">
      <span aria-hidden="true" className="inline-block size-1.5 bg-amber" />
      Your pod
    </span>
  );
}

/** One tier's band over its rows: its number, its title, the points it holds and how many pods stand in it. */
export function TierBand({
  tier,
  pods,
  as: Tag = "div",
  id,
  className,
}: {
  tier: PodTier;
  pods: number;
  as?: "div" | "h3";
  id?: string;
  className?: string;
}) {
  return (
    <Tag id={id} className={cn("flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1", className)}>
      <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className={LABEL}>
          Tier <span className="sr-only">{tier.tier}</span>
          <span aria-hidden="true" className="font-display text-2xl leading-none tracking-normal text-foreground">
            {tier.tier}
          </span>
        </span>
        <span className="font-display text-2xl leading-none">{tier.title}</span>
      </span>
      <span className="text-[13px] uppercase tracking-[0.08em] text-ink-faint">
        {podTierRangeLabel(tier)} points · {pods} {pods === 1 ? "pod" : "pods"}
      </span>
    </Tag>
  );
}

/** What a row prints under a pod's name: its privacy, its players and, in a tier, its place on the whole board. */
function podSubline(entry: LeaderboardEntry, overall: boolean): ReactNode {
  const privacy = entry.pod.isPrivate ? "Private pod" : "Public pod";
  const players = `${entry.players} ${entry.players === 1 ? "player" : "players"}`;
  const parts = [privacy, players];
  if (entry.pod.tagline) parts.push(entry.pod.tagline);
  if (overall) parts.push(`${ordinal(entry.rank)} overall`);
  return parts.join(" · ");
}

type PodBoardProps = {
  /** The rows on show, in board order. */
  pods: readonly LeaderboardEntry[];
  /** Every pod on the board in this scope, which is what a pod's place in its tier is counted against. */
  board: readonly LeaderboardEntry[];
  /** The one tier on show, or null when every tier is shown. */
  tier: PodTier | null;
  /** What a screen reader calls the table. */
  caption: string;
  /** The addresses of the account's own pods, each marked "Your pod". */
  yourSlugs?: ReadonlySet<string>;
  /** The pod that has just climbed, and the words that say so. */
  mark?: { slug: string; text: string } | null;
};

/**
 * The board of pods as a table: rank, pod, tier, pod points, games and
 * trophies. A tier's rows stand under the tier's band. In one tier the rank
 * is the pod's place in that tier; over every tier it is its place on the
 * board. Below 640px the same rows become a stacked list.
 */
export function PodBoard({ pods, board, tier, caption, yourSlugs, mark }: PodBoardProps) {
  const ranks = tierRanks(board);
  const groups: TierGroup[] = tier ? [{ tier, entries: [...pods] }] : tierGroups(pods);
  const inTier = tier !== null;

  const shownRank = (entry: LeaderboardEntry) => (inTier ? (ranks.get(entry.pod.slug) ?? 1) : entry.rank);

  const rowMarks = (entry: LeaderboardEntry) => (
    <>
      {yourSlugs?.has(entry.pod.slug) ? <YourPodTag /> : null}
      {mark?.slug === entry.pod.slug ? <ClimbMark text={mark.text} /> : null}
    </>
  );

  const mobile = (
    <div className="mt-5 sm:hidden">
      {groups.map((group) => (
        <section key={group.tier.tier} aria-labelledby={`tier-band-${group.tier.tier}`}>
          <TierBand
            as="h3"
            id={`tier-band-${group.tier.tier}`}
            tier={group.tier}
            pods={group.entries.length}
            className="border-t-2 border-foreground pt-3"
          />
          <ul className="mt-1">
            {group.entries.map((entry) => {
              const rank = shownRank(entry);
              return (
                <li
                  key={entry.pod.slug}
                  data-pod-row={entry.pod.slug}
                  className={cn(
                    "border-b-2 border-border py-3 last:border-b-0",
                    mark?.slug === entry.pod.slug && "motion-safe:animate-score-flash",
                  )}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        "w-8 shrink-0 font-display text-4xl leading-none",
                        rank === 1 ? "text-gold" : "text-foreground",
                      )}
                    >
                      {rank}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <Link data-pod-link={entry.pod.slug} to={podPath(entry.pod.slug)} className={POD_LINK}>
                          {entry.pod.name}
                        </Link>
                        {rowMarks(entry)}
                      </div>
                      <p className="mt-1 text-[13px] leading-snug text-ink-faint">{podSubline(entry, inTier)}</p>
                      <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[15px] text-ink-soft">
                        <span>
                          <span className="font-display text-2xl leading-none text-foreground">
                            {entry.points.toLocaleString("en-US")}
                          </span>{" "}
                          pod points
                        </span>
                        <span>{entry.games} games</span>
                        <span>{entry.trophies} trophies</span>
                      </div>
                      <TierCell points={entry.points} className="mt-2" />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );

  const table = (
    <div className="mt-5 hidden sm:block">
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b-2 border-foreground">
            <th scope="col" className={cn(HEADER, "w-8 pr-1")}>
              Rank
            </th>
            <th scope="col" className={HEADER}>
              Pod
            </th>
            <th scope="col" className={cn(HEADER, "hidden w-56 pr-2 md:table-cell")}>
              Tier
            </th>
            <th scope="col" className={cn(HEADER, "w-14 pr-1 text-right md:w-24")}>
              Pod points
            </th>
            <th scope="col" className={cn(HEADER, "w-12 pr-1 text-right md:w-16")}>
              Games
            </th>
            <th scope="col" className={cn(HEADER, "w-16 text-right md:w-20")}>
              Trophies
            </th>
          </tr>
        </thead>
        {groups.map((group) => (
          <tbody key={group.tier.tier}>
            <tr>
              <th scope="colgroup" colSpan={6} className="border-b-2 border-border bg-card px-3 py-2">
                <TierBand tier={group.tier} pods={group.entries.length} />
              </th>
            </tr>
            {group.entries.map((entry) => {
              const rank = shownRank(entry);
              return (
                <tr
                  key={entry.pod.slug}
                  data-pod-row={entry.pod.slug}
                  className={cn(
                    "border-b-2 border-border last:border-b-0",
                    mark?.slug === entry.pod.slug && "motion-safe:animate-score-flash",
                  )}
                >
                  <td className="py-3 pr-1 align-top">
                    <span
                      className={cn(
                        "font-display text-4xl leading-none md:text-5xl",
                        rank === 1 ? "text-gold" : "text-foreground",
                      )}
                    >
                      {rank}
                    </span>
                  </td>
                  <td className="min-w-0 py-3 pr-2 align-top">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <Link data-pod-link={entry.pod.slug} to={podPath(entry.pod.slug)} className={POD_LINK}>
                        {entry.pod.name}
                      </Link>
                      {rowMarks(entry)}
                    </div>
                    <p className="mt-1 text-[13px] leading-snug text-ink-faint">{podSubline(entry, inTier)}</p>
                    {/* Below md the tier stands under the name, where it has the whole cell's width. */}
                    <TierCell points={entry.points} className="mt-2 md:hidden" />
                  </td>
                  <td className="hidden w-56 py-3 pr-2 align-top md:table-cell">
                    <TierCell points={entry.points} />
                  </td>
                  <td className="py-3 pr-1 text-right align-top">
                    <span className={NUMBER}>{entry.points.toLocaleString("en-US")}</span>
                  </td>
                  <td className="py-3 pr-1 text-right align-top">
                    <span className="text-[15px] text-ink-soft">{entry.games}</span>
                  </td>
                  <td className="py-3 text-right align-top">
                    <span className="text-[15px] text-ink-soft">{entry.trophies}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        ))}
      </table>
    </div>
  );

  return (
    <>
      {mobile}
      {table}
    </>
  );
}

type TierRailProps = {
  /** Every tier that has a pod, highest first, with its count. */
  counts: readonly { tier: PodTier; pods: number }[];
  /** How many pods the board holds. */
  total: number;
  /** The tier on show, or null for every tier. */
  active: number | null;
  /** The tier of the account's own pod, marked in amber. */
  yourTier: number | null;
  /** Choosing a tier; "all" shows every tier, and "mine" follows the account's own pod. */
  onChoose: (choice: "all" | "mine" | number) => void;
};

const RAIL_CELL =
  "flex min-h-14 min-w-[5.25rem] flex-col items-start gap-0.5 border-2 px-2 py-1.5 text-left transition-colors";

/**
 * The ladder as a row of tier cells: every tier that has a pod, highest
 * first, each with its number and its count of pods. The chosen cell takes
 * the gold frame; the account's own tier wears an amber mark.
 */
export function TierRail({ counts, total, active, yourTier, onChoose }: TierRailProps) {
  return (
    <div role="group" aria-label="Tiers" className="mt-1.5 flex flex-wrap gap-2">
      <button
        type="button"
        aria-pressed={active === null}
        onClick={() => onChoose("all")}
        className={cn(
          RAIL_CELL,
          active === null ? "border-gold bg-gold/10" : "border-border hover:border-foreground",
        )}
      >
        <span className="font-display text-2xl leading-none text-foreground">All</span>
        <span className="text-[13px] leading-snug text-ink-soft">
          {total} {total === 1 ? "pod" : "pods"}
        </span>
      </button>
      {counts.map(({ tier, pods }) => {
        const yours = yourTier === tier.tier;
        return (
          <button
            key={tier.tier}
            type="button"
            aria-pressed={active === tier.tier}
            aria-label={`${podTierLabel(tier)}${yours ? ", your tier" : ""}, ${pods} ${pods === 1 ? "pod" : "pods"}`}
            title={podTierLabel(tier)}
            onClick={() => onChoose(yours ? "mine" : tier.tier)}
            className={cn(
              RAIL_CELL,
              active === tier.tier ? "border-gold bg-gold/10" : "border-border hover:border-foreground",
            )}
          >
            <span className="flex items-center gap-1.5">
              <span aria-hidden="true" className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink-faint">
                Tier
              </span>
              <span aria-hidden="true" className="font-display text-2xl leading-none tracking-normal text-foreground">
                {tier.tier}
              </span>
              {yours ? <span aria-hidden="true" className="inline-block size-2 bg-amber" /> : null}
            </span>
            <span className="text-[13px] leading-snug text-ink-soft">
              {pods} {pods === 1 ? "pod" : "pods"}
            </span>
          </button>
        );
      })}
    </div>
  );
}
