/**
 * Turning the API's trophy states into what the trophy case draws: which
 * trophies belong to a pod or a player, whether they are earned or locked,
 * which category they sit in, and what a replay should play.
 */
import { TROPHY_CATEGORY_LABELS, trophyById, type TrophyCategory, type TrophyDefinition, type TrophyOwner } from "@shared/trophies";
import type { GameAward, TrophyAwardEvent, TrophyState } from "@shared/api";

export type TrophyShowcaseItem = {
  definition: TrophyDefinition;
  /** The earned state, or null while the trophy is still locked. */
  state: TrophyState | null;
  earned: boolean;
  /** True when the trophy has never been earned. */
  locked: boolean;
  /** A secret trophy is drawn as a square with no name and no points. */
  secretLocked: boolean;
  /** The owner switched this trophy off for the pod. */
  disabled: boolean;
  /** The label of the highest earned step, such as "50 games". */
  tierLabel: string | null;
  /** The points the trophy counts for now; 0 while it is switched off. */
  points: number;
};

export type TrophyCategoryGroup = {
  category: TrophyCategory;
  label: string;
  trophies: TrophyDefinition[];
};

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

/** Every trophy of one owner, in display order, with its current earned state. */
export function trophyShowcase(
  definitions: readonly TrophyDefinition[],
  awards: readonly TrophyState[],
  disabledIds: readonly string[],
  owner: TrophyOwner,
  playerId: string | null = null,
): TrophyShowcaseItem[] {
  const states = awardStatesByTrophy(awards);
  const disabled = new Set(disabledIds);

  return definitions
    .filter((definition) => definition.owner === owner)
    .map((definition) => {
      const state = states.get(awardKey(owner, playerId, definition.id)) ?? null;
      const tier = state ? definition.tiers[state.tier] : undefined;
      const switchedOff = disabled.has(definition.id);
      return {
        definition,
        state,
        earned: state !== null,
        locked: state === null,
        secretLocked: definition.secret && state === null,
        disabled: switchedOff,
        tierLabel: tier?.label ?? null,
        points: switchedOff ? 0 : state?.points ?? 0,
      };
    });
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
    // A switched-off trophy counts zero now, but its award was earned at its step's value.
    points: definition?.tiers[state.tier]?.points ?? state.points,
    gameId: "",
    earnedAt: state.earnedAt,
    fromArchive: state.fromArchive,
  };
}

/** The name a game log badge gives on hover or focus. */
export function awardBadgeLabel(award: GameAward): string {
  const definition = trophyById(award.trophyId);
  if (!definition) return award.trophyId;
  const tier = definition.tiers[award.tier]?.label;
  return tier ? `${definition.name} · ${tier}` : definition.name;
}

/** Arcade-style points with thousands separators. */
export function formatTrophyPoints(points: number): string {
  return points.toLocaleString("en-US");
}
