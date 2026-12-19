import { useMemo, useState } from "react";
import { Link } from "react-router";

import type { LeaderboardEntry, LeaderboardResponse } from "@shared/api";
import { podTierByNumber, podTierFor, type PodTier } from "@shared/pod-tier";

import { ClimbScreen } from "@/components/awards/climb-screen";
import { PodBoard, TierRail } from "@/components/pod-board";
import { YourPodStrip } from "@/components/your-pod-strip";
import { boardMovement, type BoardMovement } from "@/lib/board-movement";
import {
  boardCaption,
  leaderboardScopeLabel,
  podsInTier,
  tierCounts,
  yourRankedPod,
} from "@/lib/leaderboard-view";
import { playTap } from "@/lib/sound";
import { useDocumentTitle } from "@/lib/use-document-title";

/** A made-up board of fourteen pods, spread over the ladder. */
const SAMPLE_PODS: readonly [slug: string, name: string, tagline: string | null, isPrivate: boolean, players: number][] = [
  ["the-99-club", "The 99 Club", "Three tables every Friday", false, 11],
  ["blind-eternities", "Blind Eternities", null, true, 5],
  ["thursday-night", "Thursday Night Pod", "Commander games, recorded by hand after play", false, 6],
  ["pizza-priority", "Pizza & Priority", "Stack first, slices after", false, 4],
  ["rule-zero", "The Rule Zero", null, false, 7],
  ["budget-brews", "Budget Brews", "Every deck under fifty dollars", false, 5],
  ["salt-mine", "Salt Mine", null, true, 4],
  ["mana-dorks", "Mana Dorks", null, false, 3],
  ["counterspell-cove", "Counterspell Cove", "Leave the mana open", false, 6],
  ["the-stack", "The Stack", null, false, 4],
  ["fresh-precons", "Fresh Precons", "Unsleeved and proud", false, 5],
];

/** Each sample pod's points all time, then this season. */
const SAMPLE_POINTS: Record<string, [all: number, season: number]> = {
  "the-99-club": [27500, 5200],
  "blind-eternities": [14200, 2400],
  "thursday-night": [9800, 1950],
  "pizza-priority": [7100, 2100],
  "rule-zero": [4300, 1800],
  "budget-brews": [3400, 1650],
  "salt-mine": [2100, 1200],
  "mana-dorks": [1900, 900],
  "counterspell-cove": [1650, 620],
  "the-stack": [950, 310],
  "fresh-precons": [500, 120],
};

function board(scope: "all" | "season", points: Record<string, number> = {}, omitted: readonly string[] = []): LeaderboardResponse {
  const rows = SAMPLE_PODS.flatMap(([slug, name, tagline, isPrivate, players]): LeaderboardEntry[] => {
    if (omitted.includes(slug)) return [];
    const value = points[slug] ?? SAMPLE_POINTS[slug]?.[scope === "all" ? 0 : 1];
    if (value === undefined) return [];
    return [
      {
        rank: 0,
        pod: {
          slug,
          name,
          tagline,
          isPrivate,
          seasonIds: ["2026-09"],
          skin: { accent: "gold", pattern: "grid" },
          banner: { scene: "void" },
          timeZone: "UTC",
        },
        points: value,
        games: 40,
        players,
        trophies: 9,
      },
    ];
  });
  rows.sort((first, second) => second.points - first.points || first.pod.name.localeCompare(second.pod.name));
  let rank = 0;
  let previous: number | null = null;
  rows.forEach((row, index) => {
    if (row.points !== previous) {
      rank = index + 1;
      previous = row.points;
    }
    row.rank = rank;
  });
  return { scope, seasonId: scope === "season" ? "2026-09" : null, pods: rows };
}

const SEASON_BEFORE = board("season", { "thursday-night": 1950 });
const CLIMB_AFTER = board("season", { "thursday-night": 2450 });
const PROMOTION_AFTER = board("season", { "thursday-night": 3300 });
const DEBUT_BEFORE = board("season", { "thursday-night": 1950 }, ["mana-dorks"]);
const DEBUT_AFTER = board("season", { "thursday-night": 2450, "mana-dorks": 2350 });

/** The three climbs the gallery can play, worked out from sample boards the way the pod page works one out. */
const SCENES: { label: string; note: string; movement: BoardMovement; after: LeaderboardResponse }[] = [
  {
    label: "Climb",
    note: "Thursday Night Pod passes two pods inside its tier.",
    movement: boardMovement(SEASON_BEFORE, CLIMB_AFTER, "thursday-night")!,
    after: CLIMB_AFTER,
  },
  {
    label: "Promotion",
    note: "Thursday Night Pod rises from Deck Techs to cEDH Curious.",
    movement: boardMovement(SEASON_BEFORE, PROMOTION_AFTER, "thursday-night")!,
    after: PROMOTION_AFTER,
  },
  {
    label: "Debut",
    note: "Mana Dorks was not on the board; it lands in fourth place.",
    movement: boardMovement(DEBUT_BEFORE, DEBUT_AFTER, "mana-dorks")!,
    after: DEBUT_AFTER,
  },
];

const YOUR_SLUGS = ["thursday-night", "fresh-precons"];

/**
 * The developer's board gallery, at `/dev/board`. Like the trophy gallery, it
 * is built only into the development app, is never linked from the site and
 * calls no API: it draws the tiered board with sample pods and plays the
 * three climbs, so each can be checked without recording a game.
 */
export default function DevBoardGalleryPage() {
  useDocumentTitle("Board gallery · MTGPod (development)");

  // `?view=all` opens every tier and `?scope=season` the seasonal board, for a direct look at either.
  const params = new URLSearchParams(window.location.search);
  const [scope, setScope] = useState<"all" | "season">(params.get("scope") === "season" ? "season" : "all");
  const [choice, setChoice] = useState<"all" | "mine" | number>(params.get("view") === "all" ? "all" : "mine");
  const [playing, setPlaying] = useState<BoardMovement | null>(null);

  const pods = useMemo(() => board(scope).pods, [scope]);
  const counts = useMemo(() => tierCounts(pods), [pods]);
  const present = useMemo(() => new Set(counts.map(({ tier }) => tier.tier)), [counts]);
  const yourEntry = yourRankedPod(pods, YOUR_SLUGS);
  const yourTier = yourEntry ? podTierFor(yourEntry.points).tier : null;
  const activeTier =
    choice === "all" ? null : choice === "mine" ? yourTier : present.has(choice) ? choice : yourTier;
  const tier: PodTier | null = activeTier === null ? null : podTierByNumber(activeTier);
  const visible = activeTier === null ? pods : podsInTier(pods, activeTier);
  const seasonText = leaderboardScopeLabel(scope, scope === "season" ? "2026-09" : null);

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <main id="content" className="mx-auto w-full max-w-5xl px-4 py-8 md:px-6 md:py-10">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-border pb-3">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-display text-3xl leading-none text-gold">MTGPod</span>
            <span className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft">Board gallery</span>
            <span className="border-2 border-amber px-1.5 py-0.5 text-[13px] font-bold uppercase tracking-[0.08em] text-amber">
              Dev only
            </span>
          </div>
          <Link
            to="/leaderboard"
            className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft underline underline-offset-4 hover:text-foreground"
          >
            Back to the Pods board
          </Link>
        </header>

        <h1 className="mt-8 font-display text-4xl leading-none md:text-6xl">Board gallery</h1>
        <p className="mt-2 max-w-2xl text-base text-ink-soft">
          The tiered board and its three climbs, drawn with sample pods, so each can be checked without recording a
          game.
        </p>

        <section className="mt-6" aria-labelledby="climbs-heading">
          <h2 id="climbs-heading" className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft">
            Climbs
          </h2>
          <div className="mt-2 grid gap-3 sm:grid-cols-3">
            {SCENES.map((scene) => (
              <button
                key={scene.label}
                type="button"
                data-scene={scene.label.toLowerCase()}
                onClick={() => setPlaying(scene.movement)}
                className="min-h-14 border-2 border-border bg-card px-3 py-2 text-left transition-colors hover:border-foreground"
              >
                <span className="block font-display text-2xl leading-none">Play {scene.label.toLowerCase()}</span>
                <span className="mt-1 block text-[13px] leading-snug text-ink-soft">{scene.note}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="mt-6 border-2 border-amber/70 bg-card p-4">
          <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-amber">Developer tool, not part of the site</p>
          <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-ink-soft">
            This page is built only into the development app and is not linked from anywhere. It makes no API calls,
            and a production build leaves it out completely. Type{" "}
            <span className="text-foreground">/dev/board</span> to come back.
          </p>
        </section>

        <section className="mt-8 flex flex-wrap items-end justify-between gap-x-4 gap-y-3 border-y-2 border-foreground py-3">
          <div role="group" aria-label="Board scope" className="flex flex-wrap gap-2">
            {(["all", "season"] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={scope === option}
                onClick={() => {
                  playTap();
                  setScope(option);
                }}
                className={
                  scope === option
                    ? "min-h-11 border-2 border-gold bg-gold/10 px-3 text-[13px] font-bold uppercase tracking-[0.06em] md:min-h-10"
                    : "min-h-11 border-2 border-border px-3 text-[13px] font-bold uppercase tracking-[0.06em] text-ink-soft hover:border-foreground hover:text-foreground md:min-h-10"
                }
              >
                {option === "all" ? "All time" : "This season"}
              </button>
            ))}
          </div>
          <p className="text-[15px] text-ink-soft">{seasonText}</p>
        </section>

        <YourPodStrip
          entry={yourEntry}
          board={pods}
          hiddenNames={[]}
          unrankedNames={["A pod with three games"]}
        />

        <div className="mt-6">
          <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft">Tier</p>
          <TierRail
            counts={counts}
            total={pods.length}
            active={activeTier}
            yourTier={yourTier}
            onChoose={(next) => {
              playTap();
              setChoice(next);
            }}
          />
        </div>

        <PodBoard
          pods={visible}
          board={pods}
          tier={tier}
          caption={boardCaption(seasonText, tier)}
          yourSlugs={new Set(YOUR_SLUGS)}
          mark={{ slug: "thursday-night", text: "Up 2 places" }}
        />

        <p className="mt-10 border-t-2 border-border pt-3 text-[13px] text-ink-faint">
          MTGPod's developer board gallery. This address is never shown to players.
        </p>
      </main>

      {playing ? <ClimbScreen movement={playing} board={SCENES.find((scene) => scene.movement === playing)?.after.pods ?? null} onDone={() => setPlaying(null)} /> : null}
    </div>
  );
}
