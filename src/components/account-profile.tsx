/**
 * The body of an account's profile, shared by the public profile of an account
 * and by My profile. Each row is one pod the account has a name in: the pod's
 * banner, its name, and the name's record there. What only the account itself
 * may see (its role, its member's email, the Edit tools) is passed in by My
 * profile, so the public page never draws it.
 */
import type { ReactNode } from "react";
import { Link } from "react-router";

import { PodBanner } from "@/components/pod-banner";
import { RateBar } from "@/components/rate-bar";
import { podBannerFigures } from "@/lib/pod-banner-view";
import { ACCENT_TEXT, podSkinOf } from "@/lib/pod-skin";
import { podPath } from "@/lib/pod-view";
import { rateLabel, recordLine } from "@/lib/profile-view";
import { cn } from "@/lib/utils";
import type { PlayerRecord } from "@shared/stats";
import type { ProfilePod } from "@shared/public-profile";
import type { PlayerSummary } from "@shared/api";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const NUMERAL = "mt-1 font-display text-5xl leading-none";

/**
 * The account's record over every pod: games, wins, win rate and the trophies
 * it earned. The win rate can be left out, as My profile does where only the
 * quick figures stand beside the card.
 */
export function AccountTotals({
  totals,
  trophies,
  className,
  showRate = true,
}: {
  totals: PlayerRecord;
  trophies: number;
  className?: string;
  /** False leaves out the win rate, so three cells stand in one row at every width. */
  showRate?: boolean;
}) {
  return (
    <div className={cn("grid gap-3", showRate ? "grid-cols-2 lg:grid-cols-4" : "grid-cols-3", className)}>
      <div className="border-2 border-border p-3">
        <p className={LABEL}>Games</p>
        <p className={NUMERAL}>{totals.games}</p>
      </div>
      <div className="border-2 border-border p-3">
        <p className={LABEL}>Wins</p>
        <p className={cn(NUMERAL, ACCENT_TEXT)}>{totals.wins}</p>
      </div>
      {showRate ? (
        <div className="border-2 border-border p-3">
          <p className={LABEL}>Win rate</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <RateBar value={totals.rate} />
            <span className="text-[15px] text-ink-soft">{rateLabel(totals.rate)}</span>
          </div>
        </div>
      ) : null}
      <div className="border-2 border-border p-3">
        <p className={LABEL}>Trophies</p>
        <p className={NUMERAL}>{trophies}</p>
      </div>
    </div>
  );
}

type AccountPodRowProps = {
  entry: ProfilePod;
  /** True while the pod's banner figures may idle. */
  animate: boolean;
  /**
   * Links the claimed name. Omitted on the account's own public profile, where
   * the name is the page's subject.
   */
  playerHref?: (player: PlayerSummary) => string;
  /** A tag beside the pod's name, such as the account's role. */
  headingExtra?: ReactNode;
  /** A quiet line under the names, such as what the account's role means. */
  note?: ReactNode;
  /** Quiet actions at the right of the row. */
  actions?: ReactNode;
  /** A form or a further detail under the row. */
  children?: ReactNode;
};

/** One pod on an account's profile: its banner, its name and the account's record there. */
export function AccountPodRow({
  entry,
  animate,
  playerHref,
  headingExtra,
  note,
  actions,
  children,
}: AccountPodRowProps) {
  const { pod, player, players, record } = entry;
  const skin = podSkinOf(pod);

  return (
    <li className="border-b-2 border-border py-4">
      <Link
        to={podPath(pod.name)}
        aria-label={`Open ${pod.name}`}
        className="block focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
      >
        <PodBanner
          scene={pod.banner.scene}
          figures={podBannerFigures(players, skin)}
          animate={animate}
          shape="strip"
          name={pod.name}
          className="border-2 border-border"
        />
      </Link>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Link
              to={podPath(pod.name)}
              className="text-base font-bold uppercase tracking-wide hover:underline hover:underline-offset-4"
            >
              {pod.name}
            </Link>
            {headingExtra}
            {pod.isPrivate ? (
              <span className="text-[13px] uppercase tracking-[0.06em] text-ink-faint">Private</span>
            ) : null}
          </div>
          <p className="mt-1 text-[15px] text-ink-soft">
            {player ? (
              <>
                {playerHref ? (
                  <Link
                    to={playerHref(player)}
                    className="font-bold text-foreground underline underline-offset-4"
                  >
                    {player.name}
                  </Link>
                ) : (
                  <span className="font-bold uppercase tracking-wide text-foreground">{player.name}</span>
                )}
                {record ? <span className="text-ink-faint"> · {recordLine(record)}</span> : null}
              </>
            ) : (
              <span className="text-ink-faint">No roster name claimed yet.</span>
            )}
          </p>
          {note ? <p className="mt-1 text-[15px] text-ink-soft">{note}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
      </div>
      {children}
    </li>
  );
}
