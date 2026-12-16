/**
 * Turning the API's trophy states into what the trophy case draws: which
 * trophies belong to a pod or a player, what a replay should play, and the
 * words a badge card uses.
 */
import { BUILT_TROPHIES, TROPHY_CATEGORY_LABELS, trophyById, type TrophyCategory, type TrophyDefinition, type TrophyOwner } from "@shared/trophies";
import type { GameAward, GameRecord, TrophyAwardEvent, TrophyState } from "@shared/api";

/** One earned trophy as a shelf draws it. Unearned trophies are never shown. */
export type TrophyShowcaseItem = {
  definition: TrophyDefinition;
  state: TrophyState;
  /** The label of the earned step, such as "50 games". */
  tierLabel: string | null;
  /** The points the trophy counts for now. */
  points: number;
};

export type TrophyCategoryGroup = {
  category: TrophyCategory;
  label: string;
  trophies: TrophyDefinition[];
};

/** Plays one trophy a game earned on the award screen. */
export type GameAwardPlay = (game: GameRecord, award: GameAward, index: number) => void;

function awardKey(owner: TrophyOwner, playerId: string | null, trophyId: string): string {
  return `${owner}:${playerId ?? ""}:${trophyId}`;
}

/** The earned state by trophy, for the owner and player asked about. */
export function awardStatesByTrophy(awards: readonly TrophyState[]): Map<string, TrophyState> {
  const states = new Map<string, TrophyState>();
  for (const award of awards) {
    states.set(awardKey(award.owner, award.playerId, award.trophyId), award);
  }
  return states;
}

const TROPHY_ORDER = new Map(BUILT_TROPHIES.map((trophy, index) => [trophy.id, index]));

/** Turns one earned state into its shelf item, or null for a trophy this app does not know. */
export function showcaseItemFor(state: TrophyState): TrophyShowcaseItem | null {
  const definition = trophyById(state.trophyId);
  if (!definition) return null;
  return {
    definition,
    state,
    tierLabel: definition.tiers[state.tier]?.label ?? null,
    points: state.points,
  };
}

function orderOf(trophyId: string): number {
  return TROPHY_ORDER.get(trophyId) ?? Number.MAX_SAFE_INTEGER;
}

/**
 * The trophies of one owner that have been earned, in display order. Only earned
 * trophies are returned: an unearned trophy is not drawn anywhere.
 */
export function trophyShowcase(
  awards: readonly TrophyState[],
  owner: TrophyOwner,
  playerId: string | null = null,
): TrophyShowcaseItem[] {
  return awards
    .filter((award) => award.owner === owner && award.playerId === playerId)
    .flatMap((state) => {
      const item = showcaseItemFor(state);
      return item ? [item] : [];
    })
    .sort(
      (first, second) =>
        orderOf(first.definition.id) - orderOf(second.definition.id),
    );
}

/** A trophy list grouped by category, in the order the trophies first appear. */
export function trophyCategoryGroups(definitions: readonly TrophyDefinition[]): TrophyCategoryGroup[] {
  const order: TrophyCategory[] = [];
  const groups = new Map<TrophyCategory, TrophyDefinition[]>();

  for (const definition of definitions) {
    const group = groups.get(definition.category);
    if (group) {
      group.push(definition);
    } else {
      groups.set(definition.category, [definition]);
      order.push(definition.category);
    }
  }

  return order.map((category) => ({
    category,
    label: TROPHY_CATEGORY_LABELS[category],
    trophies: groups.get(category) ?? [],
  }));
}

/** A single earned trophy, shaped as one award for the award screen. */
export function replayAward(state: TrophyState, nonce = "replay"): TrophyAwardEvent {
  const definition = trophyById(state.trophyId);
  return {
    id: `${nonce}:${state.owner}:${state.playerId ?? "pod"}:${state.trophyId}`,
    trophyId: state.trophyId,
    owner: state.owner,
    playerId: state.playerId,
    tier: state.tier,
    // The award replays at the points its step carries.
    points: definition?.tiers[state.tier]?.points ?? state.points,
    gameId: "",
    earnedAt: state.earnedAt,
    fromArchive: state.fromArchive,
  };
}

/** A trophy one game earned, shaped as the one award the screen plays for it. */
export function gameAwardEvent(game: GameRecord, award: GameAward, index: number): TrophyAwardEvent {
  const definition = trophyById(award.trophyId);
  return {
    ...award,
    id: `${game.id}:${award.owner}:${award.playerId ?? "pod"}:${award.trophyId}:${index}`,
    points: definition?.tiers[award.tier]?.points ?? 0,
    gameId: game.id,
    earnedAt: game.createdAt,
    fromArchive: false,
  };
}

/** The points a game's badge was earned at: its step's value. */
export function awardPoints(award: GameAward): number {
  return trophyById(award.trophyId)?.tiers[award.tier]?.points ?? 0;
}

/** A game badge's trophy name and the step it earned, kept apart so a card can set them on two lines. */
export function awardBadgeParts(award: GameAward): { name: string; tier: string | null } {
  const definition = trophyById(award.trophyId);
  if (!definition) return { name: award.trophyId, tier: null };
  return { name: definition.name, tier: definition.tiers[award.tier]?.label ?? null };
}

/** The name a game log badge gives on hover or focus. */
export function awardBadgeLabel(award: GameAward): string {
  const { name, tier } = awardBadgeParts(award);
  return tier ? `${name} · ${tier}` : name;
}

/** Arcade-style points with thousands separators. */
export function formatTrophyPoints(points: number): string {
  return points.toLocaleString("en-US");
}
