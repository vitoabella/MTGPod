/**
 * How a save moved a pod on the board of pods. The pod page reads the board
 * before and after a save; when the pod's points grew and its place rose, the
 * last award hands over to the board, which plays the climb. Nothing here
 * knows how to draw: it only compares two boards and describes the change.
 */
import type { LeaderboardResponse } from "@shared/api";
import { podTierFor } from "@shared/pod-tier";

export type BoardScope = "all" | "season";

/** Where one pod stands on a board. */
export type BoardStanding = {
  /** The pod's rank, counting from 1. Pods with the same points share a rank. */
  rank: number;
  points: number;
  tier: number;
};

/** A climb stays in its tier, a promotion rises to a higher one, and a debut is the pod's first time on the board. */
export type BoardMovementKind = "climb" | "promotion" | "debut";

/** A pod that the moving pod overtook. */
export type OvertakenPod = {
  slug: string;
  name: string;
  points: number;
};

export type BoardMovement = {
  scope: BoardScope;
  /** The season a seasonal board covers, or null for all time. */
  seasonId: string | null;
  /** The pod that moved. */
  slug: string;
  /** The pod's name, as the board prints it. */
  name: string;
  kind: BoardMovementKind;
  /** Where the pod stood before the save. Null when it was not on the board. */
  from: BoardStanding | null;
  /** Where the pod stands now. */
  to: BoardStanding;
  /** How many points the save added. */
  gained: number;
  /** The pods it passed, nearest its new place first. Empty for a debut. */
  passed: OvertakenPod[];
};

function cleanRank(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 ? value : null;
}

function cleanPoints(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.floor(value) : null;
}

/** Where a pod stands on a board, or null when the board does not list it. */
export function standingOf(board: LeaderboardResponse | null | undefined, slug: string): BoardStanding | null {
  const entry = board?.pods.find((candidate) => candidate.pod.slug === slug);
  if (!entry) return null;
  return { rank: entry.rank, points: entry.points, tier: podTierFor(entry.points).tier };
}

/**
 * The movement a save caused on one board: null when the board was not read,
 * when the pod is still not on it, when its points did not grow, or when its
 * place did not rise. A pod that was not on the board before and is now makes
 * its debut.
 */
export function boardMovement(
  before: LeaderboardResponse | null,
  after: LeaderboardResponse | null,
  slug: string,
): BoardMovement | null {
  if (!before || !after) return null;
  const to = standingOf(after, slug);
  if (!to) return null;

  const from = standingOf(before, slug);
  const gained = to.points - (from?.points ?? 0);
  if (gained <= 0) return null;

  if (!from) {
    return {
      scope: after.scope,
      seasonId: after.seasonId,
      slug,
      name: after.pods.find((entry) => entry.pod.slug === slug)?.pod.name ?? slug,
      kind: "debut",
      from: null,
      to,
      gained,
      passed: [],
    };
  }
  if (to.rank >= from.rank) return null;

  const passed = after.pods.flatMap((entry) => {
    if (entry.pod.slug === slug || entry.rank <= to.rank || entry.rank > from.rank) return [];
    // A pod that was not above the mover before was never passed.
    const was = standingOf(before, entry.pod.slug);
    if (!was || was.rank >= from.rank) return [];
    return [{ slug: entry.pod.slug, name: entry.pod.name, points: entry.points }];
  });

  return {
    scope: after.scope,
    seasonId: after.seasonId,
    slug,
    name: after.pods.find((entry) => entry.pod.slug === slug)?.pod.name ?? slug,
    kind: to.tier > from.tier ? "promotion" : "climb",
    from,
    to,
    gained,
    passed,
  };
}

/** How many places a movement rose. A debut rises from off the board, so it has no count. */
export function placesGained(movement: Pick<BoardMovement, "from" | "to">): number {
  return movement.from ? movement.from.rank - movement.to.rank : 0;
}

const KIND_WEIGHT: Record<BoardMovementKind, number> = { climb: 1, promotion: 2, debut: 2 };

/**
 * The movement to play when a save moved a pod on more than one board: the
 * greater change first (a promotion or a debut over a climb), then the longer
 * climb, and all time over a season when nothing else tells them apart.
 */
export function preferMovement(candidates: readonly (BoardMovement | null)[]): BoardMovement | null {
  let chosen: BoardMovement | null = null;
  let chosenScore = -1;
  for (const movement of candidates) {
    if (!movement) continue;
    const score = KIND_WEIGHT[movement.kind] * 1_000_000 + placesGained(movement) * 10 + (movement.scope === "all" ? 1 : 0);
    if (score > chosenScore) {
      chosen = movement;
      chosenScore = score;
    }
  }
  return chosen;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readStanding(value: unknown): BoardStanding | null {
  if (!isRecord(value)) return null;
  const rank = cleanRank(value.rank);
  const points = cleanPoints(value.points);
  const tier = cleanRank(value.tier);
  if (rank === null || points === null || tier === null) return null;
  return { rank, points, tier };
}

/**
 * The movement the pod page handed over in the router's location state, or
 * null when the state carries none that can be trusted. A hand-off that
 * cannot be read is ignored rather than guessed at.
 */
export function readBoardMovement(state: unknown): BoardMovement | null {
  if (!isRecord(state) || !isRecord(state.movement)) return null;
  const value = state.movement;
  const slug = typeof value.slug === "string" && value.slug.length > 0 ? value.slug : null;
  const name = typeof value.name === "string" && value.name.length > 0 ? value.name : null;
  const scope = value.scope === "all" || value.scope === "season" ? value.scope : null;
  const to = readStanding(value.to);
  const from = value.from === null ? null : readStanding(value.from);
  const gained = cleanPoints(value.gained);
  const kind = value.kind === "climb" || value.kind === "promotion" || value.kind === "debut" ? value.kind : null;
  if (!slug || !name || !scope || !to || !gained || !kind) return null;
  if (kind === "debut" ? from !== null : from === null) return null;
  const seasonId = typeof value.seasonId === "string" ? value.seasonId : null;
  const passed = Array.isArray(value.passed)
    ? value.passed.flatMap((entry) =>
        isRecord(entry) && typeof entry.slug === "string" && typeof entry.name === "string" && cleanPoints(entry.points) !== null
          ? [{ slug: entry.slug, name: entry.name, points: cleanPoints(entry.points) ?? 0 }]
          : [],
      )
    : [];
  return { scope, seasonId, slug, name, kind, from, to, gained, passed };
}

/** What the board says about a pod that has just moved: "Up 3 places", "Promoted to Tier 7" or "On the board". */
export function movementMarkText(movement: Pick<BoardMovement, "kind" | "to" | "from">): string {
  if (movement.kind === "debut") return "On the board";
  if (movement.kind === "promotion") return `Promoted to Tier ${movement.to.tier}`;
  const places = placesGained(movement);
  return places === 1 ? "Up 1 place" : `Up ${places} places`;
}
