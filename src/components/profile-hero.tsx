/**
 * The top of My profile, drawn as a high-score table: the account's player
 * card, its quick figures and its record over every pod, season by season and
 * commander by commander, with the way on to the full statistics. It answers
 * "how am I doing, over everything and this season, and with which commanders?"
 * in one look.
 */
import type { ReactNode } from "react";
import { Link } from "react-router";

import { CommanderArt } from "@/components/commander-art";
import { CommanderName } from "@/components/commander-hover-card";
import { Glyph } from "@/components/pixel-glyph";
import { ProfileArt } from "@/components/profile-art";
import { RateBar } from "@/components/rate-bar";
import { SectionHeading } from "@/components/section-heading";
import { Button } from "@/components/ui/button";
import { ManaPips } from "@/components/mana-pips";
import { PlayerCard, cardScaleFor } from "@/components/player-card";
import { bestSeason, deckNicknameFor, isCurrentSeason, seasonName, turnsLabel } from "@/lib/account-stats-view";
import { MEDAL, METAL_INKS } from "@/lib/pixel/profile-art";
import { profilePlayerCard } from "@/lib/player-card-view";
import { MY_STATS_PATH, rateLabel } from "@/lib/profile-view";
import { seasonNumber } from "@/lib/season-view";
import type { CommanderPerformance } from "@shared/stats";
import type { MeResponse } from "@shared/api";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const NUMERAL = "font-display leading-none";

export type ProfileHeroProps = {
  profile: MeResponse;
  onEdit: () => void;
  className?: string;
};

export function ProfileHero({ profile, onEdit, className }: ProfileHeroProps) {
  return (
    <div className={className}>
      <ScoresDesign profile={profile} onEdit={onEdit} />
    </div>
  );
}

/* What the table draws with                                                         */

/** The player card with the one action that changes it. */
function HeroCard({ profile, onEdit }: { profile: MeResponse; onEdit: () => void }) {
  return (
    <section aria-label="Your player card" className="mx-auto w-full min-w-0 max-w-82">
      <PlayerCard view={profilePlayerCard(profile)} scale={cardScaleFor(324)} className="mx-auto" />
      <div className="mt-4 flex justify-center">
        <Button variant="pixel-accent" size="lg" className="h-11 px-4 md:h-10" onClick={onEdit}>
          Edit
        </Button>
      </div>
    </section>
  );
}

/** The way on to the full statistics. */
export function ViewStats({ className }: { className?: string }) {
  return (
    <Button variant="pixel-outline" size="lg" className={`h-11 px-4 md:h-10 ${className ?? ""}`} asChild>
      <Link to={MY_STATS_PATH}>View stats</Link>
    </Button>
  );
}

/** One figure: a label over a scoreboard numeral, with the glyph that stands for what it counts. */
function Figure({
  label,
  value,
  glyph,
  children,
  className,
}: {
  label: string;
  value: string;
  glyph?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <p className={LABEL}>{label}</p>
      <p className="mt-1 flex flex-wrap items-center gap-x-2">
        {glyph}
        <span className={`${NUMERAL} text-5xl`}>{value}</span>
      </p>
      {children}
    </div>
  );
}

/** A rate in whole cells, with its percentage beside it when asked. */
function RateCells({ rate, showRate = false }: { rate: number; showRate?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <RateBar value={rate} />
      {showRate ? <span className="text-[15px] text-ink-soft">{rateLabel(rate)}</span> : null}
    </span>
  );
}

/** How a commander served the account: its games, its wins, how fast it wins and how cleanly. */
function CommanderFigures({ commander }: { commander: CommanderPerformance }) {
  return (
    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px] leading-snug text-ink-soft">
      <span>
        {commander.games} {commander.games === 1 ? "game" : "games"} · {commander.wins}{" "}
        {commander.wins === 1 ? "win" : "wins"}
      </span>
      <span>wins on turn {turnsLabel(commander.winTurn)}</span>
      {commander.winOneSidedness === null ? null : (
        <span>{commander.winOneSidedness.toFixed(1)} one-sidedness</span>
      )}
    </p>
  );
}

/** A commander as a small framed picture that opens its card, as the top commanders on a pod's page do. */
function CommanderPicture({ commander, artWidth }: { commander: CommanderPerformance; artWidth: number }) {
  return (
    <CommanderName card={commander.commander} triggerClassName="block shrink-0">
      <CommanderArt card={commander.commander} artWidth={artWidth} />
    </CommanderName>
  );
}

/** "Season 3": the season's number on the calendar. */
function SeasonTitle({ seasonId }: { seasonId: string }) {
  return (
    <span className="block text-base font-bold uppercase tracking-wide">
      Season {seasonNumber(seasonId) ?? 1}
      {isCurrentSeason(seasonId) ? <span className="ml-2 text-[13px] font-bold uppercase tracking-[0.06em] text-amber">Now</span> : null}
    </span>
  );
}

/* Scores: the high-score table                                                        */

function ScoresDesign({ profile, onEdit }: { profile: MeResponse; onEdit: () => void }) {
  const { totals, trophies, performance, decks } = profile;
  const bestId = bestSeason(performance.seasons)?.seasonId ?? null;

  return (
    <div className="grid items-start gap-6 md:grid-cols-[20.5rem_minmax(0,1fr)] lg:gap-10">
      <HeroCard profile={profile} onEdit={onEdit} />

      <section aria-label="Your record over every pod" className="min-w-0">
        {/* All time stands first, in the highlight frame, as the table's own head. */}
        <div className="border-2 border-foreground p-3 md:p-4">
          <p className={LABEL}>All time</p>
          <div className="mt-2 grid grid-cols-2 gap-x-6 gap-y-3 sm:flex sm:flex-wrap sm:items-end">
            <Figure label="Wins" value={String(totals.wins)} glyph={<Glyph name="star" className="mb-1" />} />
            <Figure label="Games" value={String(totals.games)} glyph={<Glyph name="the-99" className="mb-1" />} />
            <Figure label="Win rate" value={rateLabel(totals.rate)} glyph={<Glyph name="target" className="mb-1" />} />
            <Figure label="Trophies" value={String(trophies)} glyph={<Glyph name="winner" className="mb-1" />} />
          </div>
        </div>

        <SectionHeading as="h3" id="profile-seasons-heading" className="mt-8">
          Seasons
        </SectionHeading>
        {performance.seasons.length === 0 ? (
          <p className="mt-3 text-[15px] text-ink-soft">No games recorded yet.</p>
        ) : (
          <ul aria-labelledby="profile-seasons-heading" className="mt-3 border-t-2 border-foreground">
            {performance.seasons.map((season) => (
              <li
                key={season.seasonId}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b-2 border-border py-2.5"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <ProfileArt
                    spec={MEDAL}
                    inks={season.seasonId === bestId ? undefined : METAL_INKS}
                    label={season.seasonId === bestId ? "Best season" : undefined}
                  />
                  <span className="min-w-0">
                    <SeasonTitle seasonId={season.seasonId} />
                    <span className="block text-[15px] text-ink-soft">{seasonName(season.seasonId)}</span>
                  </span>
                </span>
                <span className="text-[15px] text-ink-soft">
                  {season.wins} of {season.games}
                </span>
                <RateCells rate={season.rate} showRate />
              </li>
            ))}
          </ul>
        )}

        <SectionHeading as="h3" id="profile-commanders-heading" className="mt-8">
          Commanders
        </SectionHeading>
        {performance.commanders.length === 0 ? (
          <p className="mt-3 text-[15px] text-ink-soft">No commander has taken a seat yet.</p>
        ) : (
          <ul aria-labelledby="profile-commanders-heading" className="mt-3 border-t-2 border-foreground">
            {performance.commanders.slice(0, 4).map((entry) => (
              <li key={entry.commander.id} className="flex items-center gap-3 border-b-2 border-border py-2.5">
                <CommanderPicture commander={entry} artWidth={48} />
                <div className="min-w-0 flex-1">
                  <p className="flex min-w-0 flex-wrap items-center gap-x-2 text-[15px] leading-snug">
                    <ManaPips colors={entry.commander.colorIdentity} />
                    <span className="min-w-0 break-words font-bold">
                      {deckNicknameFor(decks, entry.commander.id) ?? entry.commander.name}
                    </span>
                  </p>
                  <CommanderFigures commander={entry} />
                </div>
                <RateCells rate={entry.rate} showRate />
              </li>
            ))}
          </ul>
        )}

        <ViewStats className="mt-6" />
      </section>
    </div>
  );
}
