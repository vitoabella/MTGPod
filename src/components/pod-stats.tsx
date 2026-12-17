import type { ReactNode } from "react";

import { Hint } from "@/components/hint";
import { PairStage } from "@/components/pair-stage";
import { PlayerFace } from "@/components/player-face";
import { PlayerName } from "@/components/player-preview";
import { ScryfallCredit } from "@/components/scryfall-credit";
import { SectionHeading } from "@/components/section-heading";
import { CommanderArt, evenPixels } from "@/components/commander-art";
import { CommanderName } from "@/components/commander-hover-card";
import { mostPairedEmpty, pairFigure, topCommanderEmpty } from "@/lib/pod-stats-view";
import { useElementWidth } from "@/lib/pixel/use-element-width";
import { SCENES_BY_ID } from "@/lib/banner/scenes";
import { resolveAccent } from "@/lib/pod-skin";
import { cn } from "@/lib/utils";
import type { BannerScene, PlayerSummary, PodAccent } from "@shared/api";
import type { CommanderLeader, PairTally } from "@shared/stats";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";

/** The frame around an art box: two cells of ink, groove and frame on every side. */
const FRAME = 20;

type TopCommandersProps = {
  /** The commanders with the most wins, most first. The first three are shown. */
  leaders: readonly CommanderLeader[];
  players: readonly PlayerSummary[];
  /** True when the figures cover every season together, rather than the season on show. */
  allTime?: boolean;
  /** The pod's accent, for a player who has chosen none of their own. */
  podAccent: PodAccent;
};

/** The faces of the players who won with a commander, each named for a screen reader. */
function Winners({ ids, players, podAccent }: { ids: readonly string[]; players: readonly PlayerSummary[]; podAccent: PodAccent }) {
  const names: string[] = [];
  const faces: ReactNode[] = [];
  for (const id of ids) {
    const player = players.find((candidate) => candidate.id === id);
    if (!player) continue;
    names.push(player.name);
    faces.push(<PlayerFace key={id} player={player} accent={resolveAccent(player.accent, podAccent)} />);
  }
  if (names.length === 0) return null;
  return (
    <span role="img" aria-label={`Won by ${names.join(", ")}`} className="flex items-center gap-1">
      {faces}
    </span>
  );
}

/** One commander on the podium: its art in a frame, and under it its wins and who won with it. */
function PodiumPlace({
  leader,
  rank,
  artWidth,
  players,
  podAccent,
  className,
}: {
  leader: CommanderLeader;
  rank: number;
  artWidth: number;
  players: readonly PlayerSummary[];
  podAccent: PodAccent;
  className?: string;
}) {
  return (
    <li className={cn("min-w-0", className)} aria-label={`Rank ${rank}`}>
      <CommanderName card={leader.commander}>
        <CommanderArt card={leader.commander} artWidth={artWidth} />
      </CommanderName>
      <p className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="flex items-baseline gap-1.5">
          <span className="font-display text-3xl leading-none md:text-4xl">{leader.wins}</span>
          <span className="text-[15px] text-ink-soft">{leader.wins === 1 ? "win" : "wins"}</span>
        </span>
        <Winners ids={leader.playerIds} players={players} podAccent={podAccent} />
      </p>
    </li>
  );
}

/**
 * The period's top commanders, as a podium of framed art: the commander with
 * the most wins stands alone above the next two. A card carries no words; its
 * wins stand under it, with the faces of the players who won with it, and
 * hovering or focusing the art opens the commander's card.
 */
export function TopCommanders({ leaders, players, allTime = false, podAccent }: TopCommandersProps) {
  const [ref, width] = useElementWidth<HTMLOListElement>();
  const shown = leaders.slice(0, 3);

  // The first card is as wide as the rail, and never wider than a card can
  // stay a card; the next two share a row under it, or a column beside it on
  // a wide screen that has stacked the rail under the table.
  const firstArt = Math.min(evenPixels(width - FRAME), 428);
  const smallArt = evenPixels((firstArt - 8) / 2);

  return (
    <section aria-labelledby="top-commanders-heading" className="min-w-0">
      <h2 id="top-commanders-heading" className={cn(LABEL, "flex flex-wrap items-center gap-x-2 gap-y-1")}>
        Top commanders
        <Hint label="How the top commanders are chosen">
          {allTime
            ? "The three commanders with the most wins, over every season together. Press a card to open it on Scryfall."
            : "The three commanders with the most wins this season. Press a card to open it on Scryfall."}
        </Hint>
      </h2>

      {shown.length > 0 ? (
        <>
          <ol
            ref={ref}
            aria-label="Commanders with the most wins"
            className="mt-3 grid grid-cols-2 gap-3 md:max-lg:grid-cols-[auto_1fr]"
          >
            {width > 0
              ? shown.map((leader, index) => (
                  <PodiumPlace
                    key={leader.commander.id}
                    leader={leader}
                    rank={index + 1}
                    artWidth={index === 0 ? firstArt : smallArt}
                    players={players}
                    podAccent={podAccent}
                    className={index === 0 ? "col-span-2 md:max-lg:row-span-2" : "md:max-lg:col-start-2"}
                  />
                ))
              : null}
          </ol>
          <ScryfallCredit className="mt-2" />
        </>
      ) : (
        <p className="mt-3 text-[15px] text-ink-soft">{topCommanderEmpty(allTime)}</p>
      )}
    </section>
  );
}

type MostPairedProps = {
  pair: PairTally | null;
  /** How many games were played in the period the pair is counted over: one season, or every season for All time. */
  totalGames: number;
  /** True when the figures cover every season together, rather than the season on show. */
  allTime?: boolean;
  /** The scene the two characters stand in: the pod's own. */
  scene: BannerScene;
  animate?: boolean;
  podAccent: PodAccent;
};

/**
 * The period's most-paired pair: the two players standing side by side in a
 * corner of the pod's own scene, facing each other with a pair of linked
 * rings between them, and their games together beside them.
 */
export function MostPaired({ pair, totalGames, allTime = false, scene, animate = true, podAccent }: MostPairedProps) {
  const figure = pair ? pairFigure(pair.games, totalGames) : null;

  return (
    <section aria-labelledby="most-paired-heading" className="border-t-2 border-border pt-6">
      <SectionHeading as="h3" id="most-paired-heading">
        Most paired
      </SectionHeading>

      {pair && figure ? (
        <div className="mt-4 grid items-center gap-x-8 gap-y-4 md:grid-cols-[minmax(0,28rem)_minmax(0,1fr)]">
          <PairStage
            scene={scene}
            players={[pair.first, pair.second]}
            emblem="links"
            animate={animate}
            podAccent={podAccent}
            label={`${pair.first.name} and ${pair.second.name} standing together in the ${SCENES_BY_ID.get(scene)?.label ?? scene}`}
          />
          <div className="min-w-0">
            <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="font-display text-5xl leading-none md:text-6xl">
                <span aria-hidden="true">{figure.figure}</span>
                <span className="sr-only">{figure.spoken}</span>
              </span>
              <span className="text-[15px] text-ink-soft">{figure.unit}</span>
            </p>
            <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-2 text-base font-bold uppercase tracking-wide">
              <PlayerName playerId={pair.first.id} face={false} />
              <span className="text-[15px] font-normal normal-case tracking-normal text-ink-soft">and</span>
              <PlayerName playerId={pair.second.id} face={false} />
            </p>
          </div>
        </div>
      ) : (
        <p className="mt-3 text-[15px] text-ink-soft">{mostPairedEmpty(allTime)}</p>
      )}
    </section>
  );
}
