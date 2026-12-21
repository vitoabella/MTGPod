/**
 * The account's extended statistics: its record over every pod as cells, its
 * seasons as a table, its commanders with how fast and how cleanly each one
 * wins, and the trophies it earned in each pod on their shelves. It is drawn
 * as boards, the way a pod's page is, in the cabinet's default gold.
 */
import type { ReactNode } from "react";
import { Link } from "react-router";

import { TrophyBadge } from "@/components/awards/trophy-badge";
import { Board } from "@/components/board";
import { CommanderArt } from "@/components/commander-art";
import { CommanderName } from "@/components/commander-hover-card";
import { Glyph } from "@/components/pixel-glyph";
import { ProfileArt } from "@/components/profile-art";
import { PixelTooltip } from "@/components/pixel-tooltip";
import { ScryfallCredit } from "@/components/scryfall-credit";
import { CellBar, RateBar } from "@/components/rate-bar";
import { SectionHeading } from "@/components/section-heading";
import { ManaPips } from "@/components/mana-pips";
import { TrophyCard, trophyWords } from "@/components/trophy-badge-button";
import { deckNicknameFor, isCurrentSeason, seasonName, turnsLabel, bestSeason } from "@/lib/account-stats-view";
import { METAL_INKS, MEDAL, CUP } from "@/lib/pixel/profile-art";
import { rateLabel } from "@/lib/profile-view";
import { podPath } from "@/lib/pod-view";
import { seasonNumber } from "@/lib/season-view";
import { oneSidednessLabel } from "@/lib/pod-view";
import { formatTrophyPoints, showcaseItemFor } from "@/lib/trophy-view";
import { cn } from "@/lib/utils";
import type { AccountDeck, MyStatsResponse, TrophyRarity } from "@shared/api";import type { CommanderPerformance, SeasonPerformance } from "@shared/stats";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const NUMERAL = "mt-1 font-display text-5xl leading-none";

/** No pod's rarity is asked for here: a trophy's card on My profile tells its name, step and points alone. */
const NO_RARITY: TrophyRarity = { podsByTrophy: {}, rankedPods: 0 };

/** One cell of the record: a label, a numeral with its glyph, and a line beneath. */
function RecordCell({
  label,
  value,
  glyph,
  children,
  accent = false,
}: {
  label: string;
  value: string;
  glyph: ReactNode;
  children?: ReactNode;
  accent?: boolean;
}) {
  return (
    <div className="border-border p-3 md:p-4">
      <p className={LABEL}>{label}</p>
      <p className="mt-1 flex flex-wrap items-center gap-x-2">
        <span className={cn(NUMERAL, accent && "text-(--pod-accent)")}>{value}</span>
        {glyph}
      </p>
      {children ? <div className="mt-2 text-[15px] leading-snug text-ink-soft">{children}</div> : null}
    </div>
  );
}

export function MyStatsView({ stats, decks }: { stats: MyStatsResponse; decks: readonly AccountDeck[] }) {
  const { totals, performance, trophies } = stats;
  const seasonIds = performance.seasons.map((season) => season.seasonId).sort();
  const bestId = bestSeason(performance.seasons)?.seasonId ?? null;
  const trophyCount = trophies.reduce((sum, entry) => sum + entry.awards.length, 0);
  const trophyPoints = trophies.reduce(
    (sum, entry) => sum + entry.awards.reduce((points, award) => points + award.points, 0),
    0,
  );
  const score = performance.winOneSidedness === null ? 0 : Math.round(performance.winOneSidedness);

  return (
    <div className="space-y-6 md:space-y-10">
      <Board>
        <SectionHeading bar emblem="star" id="my-record-heading">
          Record
        </SectionHeading>
        <div className="mt-4 grid grid-cols-2 gap-0.5 border-2 border-border bg-border xl:grid-cols-4">
          <div className="bg-(--surface)">
            <RecordCell label="Games" value={String(totals.games)} glyph={<Glyph name="the-99" />}>
              {performance.solRings} turn 1 Sol Ring{performance.solRings === 1 ? "" : "s"}
            </RecordCell>
          </div>
          <div className="bg-(--surface)">
            <RecordCell label="Wins" value={String(totals.wins)} glyph={<Glyph name="star" />} accent>
              {performance.longestWinRun > 1
                ? `Best run: ${performance.longestWinRun} in a row`
                : "No run of wins yet"}
            </RecordCell>
          </div>
          <div className="bg-(--surface)">
            <RecordCell label="Win rate" value={rateLabel(totals.rate)} glyph={<Glyph name="target" />}>
              <RateBar value={totals.rate} />
            </RecordCell>
          </div>
          <div className="bg-(--surface)">
            <RecordCell label="Trophies" value={String(trophyCount)} glyph={<ProfileArt spec={CUP} cell={4} />}>
              {formatTrophyPoints(trophyPoints)} points over every pod
            </RecordCell>
          </div>
          <div className="bg-(--surface)">
            <RecordCell label="Wins on turn" value={turnsLabel(performance.winTurn)} glyph={<Glyph name="down-to-the-wire" />}>
              The turn a won game ended on, averaged
            </RecordCell>
          </div>
          <div className="bg-(--surface)">
            <RecordCell
              label="One-sidedness"
              value={performance.winOneSidedness === null ? "—" : performance.winOneSidedness.toFixed(1)}
              glyph={<Glyph name="blowout" />}
            >
              <CellBar filled={score} of={5} />{" "}
              <span className="ml-1">{oneSidednessLabel(score) ?? "No win scored"}</span>
            </RecordCell>
          </div>
          <div className="bg-(--surface)">
            <RecordCell label="Seasons" value={String(performance.seasons.length)} glyph={<Glyph name="seasons" />}>
              {performance.seasons.length > 0
                ? `Since ${seasonName(seasonIds[0] ?? "")}`
                : "No season with a game yet"}
            </RecordCell>
          </div>
          <div className="bg-(--surface)">
            <RecordCell label="Commanders" value={String(performance.commanders.length)} glyph={<Glyph name="swords" />}>
              {performance.commanders[0]
                ? `Most won with: ${deckNicknameFor(decks, performance.commanders[0].commander.id) ?? performance.commanders[0].commander.name}`
                : "No commander has taken a seat yet"}
            </RecordCell>
          </div>
        </div>
      </Board>

      <Board>
        <SectionHeading bar emblem="seasons" id="my-seasons-heading" actions={<span className="text-[15px]">{performance.seasons.length} seasons</span>}>
          Seasons
        </SectionHeading>
        {performance.seasons.length === 0 ? (
          <p className="mt-4 border-2 border-border bg-(--surface) p-4 text-[15px] text-ink-soft">
            No games recorded yet. Your first game will open the first season here.
          </p>
        ) : (
          <ul aria-labelledby="my-seasons-heading" className="mt-4 border-t-2 border-foreground">
            {performance.seasons.map((season) => (
              <SeasonRow key={season.seasonId} season={season} best={season.seasonId === bestId} />
            ))}
          </ul>
        )}
      </Board>

      <Board>
        <SectionHeading bar emblem="swords" id="my-commanders-heading" actions={<span className="text-[15px]">{performance.commanders.length} commanders</span>}>
          Commanders
        </SectionHeading>
        {performance.commanders.length === 0 ? (
          <p className="mt-4 border-2 border-border bg-(--surface) p-4 text-[15px] text-ink-soft">
            No commander has taken a seat yet.
          </p>
        ) : (
          <ul aria-labelledby="my-commanders-heading" className="mt-4 border-t-2 border-foreground">
            {performance.commanders.map((entry) => (
              <CommanderRow key={entry.commander.id} commander={entry} decks={decks} />
            ))}
          </ul>
        )}
        <ScryfallCredit className="mt-2" />
      </Board>

      <Board>
        <SectionHeading bar emblem="cup" id="my-trophies-heading">
          Trophies
        </SectionHeading>
        {trophies.length === 0 ? (
          <p className="mt-4 border-2 border-border bg-(--surface) p-4 text-[15px] text-ink-soft">
            No trophies earned yet. The first games you record will start earning them.
          </p>
        ) : (
          <ul aria-labelledby="my-trophies-heading" className="mt-4 space-y-5">
            {trophies.map((entry) => (
              <li key={entry.podName}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <Link
                    to={podPath(entry.podName)}
                    className="text-base font-bold uppercase tracking-wide hover:underline hover:underline-offset-4"
                  >
                    {entry.podName}
                  </Link>
                  <span className="text-[15px] text-ink-soft">
                    {entry.awards.length} {entry.awards.length === 1 ? "trophy" : "trophies"}
                  </span>
                </div>
                <TrophyShelf awards={entry.awards} label={`Trophies earned in ${entry.podName}`} />
              </li>
            ))}
          </ul>
        )}
      </Board>
    </div>
  );
}

function SeasonRow({ season, best }: { season: SeasonPerformance; best: boolean }) {
  const now = isCurrentSeason(season.seasonId);
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b-2 border-border py-3">
      <span className="flex min-w-0 items-center gap-3">
        <ProfileArt spec={MEDAL} inks={best ? undefined : METAL_INKS} label={best ? "Best season" : undefined} />
        <span className="min-w-0">
          <span className="block text-base font-bold uppercase tracking-wide">
            Season {seasonNumber(season.seasonId) ?? 1}
            {now ? <span className="ml-2 text-[13px] font-bold uppercase tracking-[0.06em] text-amber">Now</span> : null}
          </span>
          <span className="block text-[15px] text-ink-soft">{seasonName(season.seasonId)}</span>
        </span>
      </span>
      <span className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[15px] text-ink-soft">
        <span>
          <span className="font-bold text-foreground">{season.wins}</span> of {season.games}{" "}
          {season.games === 1 ? "game" : "games"} won
        </span>
        <span className="inline-flex items-center gap-2">
          <RateBar value={season.rate} />
          <span className="w-10 text-right">{rateLabel(season.rate)}</span>
        </span>
      </span>
    </li>
  );
}

function CommanderRow({ commander, decks }: { commander: CommanderPerformance; decks: readonly AccountDeck[] }) {
  const nickname = deckNicknameFor(decks, commander.commander.id);
  const score =
    commander.winOneSidedness === null ? 0 : Math.round(commander.winOneSidedness);
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b-2 border-border py-3">
      <CommanderName card={commander.commander} triggerClassName="block shrink-0">
        <CommanderArt card={commander.commander} artWidth={64} />
      </CommanderName>
      <div className="min-w-0 flex-1 basis-40">
        <p className="flex min-w-0 flex-wrap items-center gap-x-2 text-[15px] leading-snug">
          <ManaPips colors={commander.commander.colorIdentity} />
          {nickname ? (
            <>
              <span className="break-words font-bold">{nickname}</span>
              <span aria-hidden="true" className="text-ink-faint">
                ·
              </span>
            </>
          ) : null}
          <CommanderName card={commander.commander} nameClassName={cn("min-w-0 break-words", nickname ? "text-ink-soft" : "font-bold")} />
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[15px] leading-snug text-ink-soft">
          <span>
            {commander.wins} of {commander.games} {commander.games === 1 ? "game" : "games"} won
          </span>
          <span>wins on turn {turnsLabel(commander.winTurn)}</span>
          <span className="inline-flex items-center gap-1">
            <CellBar filled={score} of={5} />
            {commander.winOneSidedness === null ? "no win scored" : oneSidednessLabel(score)}
          </span>
        </p>
      </div>
      <span className="inline-flex items-center gap-2">
        <RateBar value={commander.rate} />
        <span className="w-10 text-right text-[15px] text-ink-soft">{rateLabel(commander.rate)}</span>
      </span>
    </li>
  );
}

/** The trophies earned in one pod, standing on a flat shelf. Hovering, focusing or tapping a badge opens its card. */
function TrophyShelf({ awards, label }: { awards: MyStatsResponse["trophies"][number]["awards"]; label: string }) {
  return (
    <div className="mt-2 border-2 border-border bg-(--surface)">
      <ul aria-label={label} className="flex flex-wrap items-end gap-x-3 gap-y-3 px-3 pb-1 pt-3">
        {awards.map((award) => {
          const item = showcaseItemFor(award);
          if (!item) return null;
          const words = trophyWords(item, NO_RARITY);
          return (
            <li key={`${award.trophyId}`} className="w-10">
              <PixelTooltip label={words} content={<TrophyCard item={item} rarity={NO_RARITY} />}>
                <button type="button" aria-label={words} className="block p-0.5 hover:outline-2 hover:outline-offset-2 hover:outline-(--pod-accent) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground">
                  <TrophyBadge trophyId={award.trophyId} tier={award.tier} size={32} />
                </button>
              </PixelTooltip>
            </li>
          );
        })}
      </ul>
      <div aria-hidden="true" className="relative h-1 bg-border">
        <span className="absolute -top-1 left-0 h-2 w-0.5 bg-border" />
        <span className="absolute -top-1 right-0 h-2 w-0.5 bg-border" />
      </div>
    </div>
  );
}
