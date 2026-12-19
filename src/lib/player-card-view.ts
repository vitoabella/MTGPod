/**
 * What a player card shows, worked out from the facts the API sends.
 *
 * A claimed name's card stands for the account behind it: its title is the
 * account's display name, its generic mana is the account's level, its
 * subtype the title of that level, and its stats and trophies count every
 * pod. The parts the account chose (the character, the art, the mana colors
 * and the flavor text) come from its saved card.
 *
 * A name nobody has claimed yet has a card of its own, drawn from what the
 * pod knows: its mana is the level its points in this pod reach, its stats
 * are its record here, its trophies are the ones it earned here, and its
 * symbol is the core set of the season it first played in.
 */
import type {
  AccountIdentity,
  CardArt,
  ManaColor,
  MeResponse,
  PlayerCard,
  PlayerSummary,
  PodAccent,
  SeasonLook,
} from "@shared/api";
import { DEFAULT_PLAYER_CARD } from "@shared/api";
import { seasonIdForDate } from "@/lib/season-view";
import { accountIdForDisplay, titleForAccountId } from "@shared/account-name";
import { levelFor, titleFor } from "@shared/level";
import type { PublicProfile } from "@shared/public-profile";
import type { PlayerRecord } from "@shared/stats";

import { hashUnit, seedHash } from "@/lib/banner/random";
import type { AvatarParts } from "@/lib/pixel/avatar";
import { COLORLESS_FRAME, frameFor, type FrameSteps } from "@/lib/pixel/frame";
import { expansionSymbolFor, FIRST_SEASON, type ExpansionSymbol } from "@/lib/pixel/set-symbols";

/** The order a mana cost shows its colors in. */
export const MANA_COST_ORDER: readonly ManaColor[] = ["W", "U", "B", "R", "G"];

/** The colors of a cost once each, in the order of a cost. */
export function orderedColors(colors: readonly ManaColor[]): ManaColor[] {
  return MANA_COST_ORDER.filter((color) => colors.includes(color));
}

/** The symbol on a card's type bar. */
export type CardSymbol =
  | { kind: "expansion"; symbol: ExpansionSymbol }
  | /** The core set of a name still to be claimed: an "M" and the season it first played in. */
    { kind: "core"; season: number };

export type PlayerCardView = {
  /** True for the card of an account; false for the card of a name still to be claimed. */
  claimed: boolean;
  /** The ID reads as a title: `Vito, the Powerful`. */
  title: string;
  /**
   * The account's ID as it is shown, in the casing it was typed, printed once
   * in small type: the hashtag name's underscores stand for the spaces they
   * keep. Null for an unclaimed name.
   */
  accountId: string | null;
  /** The generic mana, which is a level, then the colored mana after it. */
  cost: { generic: number; colors: ManaColor[] };
  /** The words after "Creature — ". */
  subtype: string;
  flavor: string | null;
  /** Wins and games. Null until the record has been read. */
  power: number | null;
  toughness: number | null;
  trophies: number;
  art: CardArt;
  /** The character in the art. Null stands in the blank slate, the shadow with a question mark. */
  avatar: AvatarParts | null;
  symbol: CardSymbol;
  frame: FrameSteps;
  /** The accent of the name the card stands for, which the character's cloth takes. */
  accent: PodAccent;
};

/** The character of a card, or of the default card when the account has saved none. */
export function cardParts(card: PlayerCard | null | undefined): AvatarParts {
  const source = card ?? DEFAULT_PLAYER_CARD;
  return { body: source.body, hair: source.hair, skin: source.skin };
}

/**
 * The card of a name an account has claimed, or null for a name nobody has
 * claimed. The account's display name is the title; an account with no
 * display name falls back to the roster name.
 */
export function claimedPlayerCard(player: PlayerSummary, accent: PodAccent): PlayerCardView | null {
  const progress = player.progress;
  if (!player.claimed || !progress) return null;
  const card = player.card ?? DEFAULT_PLAYER_CARD;
  const colors = orderedColors(card.colors);
  return {
    claimed: true,
    title: progress.accountId
      ? titleForAccountId(progress.accountId)
      : progress.displayName || player.name,
    accountId: progress.accountId ? accountIdForDisplay(progress.accountId) : null,
    cost: { generic: progress.level, colors },
    subtype: progress.title,
    flavor: card.flavor,
    power: progress.wins,
    toughness: progress.games,
    trophies: progress.trophies,
    art: card.art,
    avatar: cardParts(card),
    // The symbol is rolled once for the person, so it is the same in every pod.
    symbol: { kind: "expansion", symbol: expansionSymbolFor(progress.accountId ?? player.name) },
    frame: frameFor(colors),
    accent,
  };
}

/**
 * The season an unclaimed name's card belongs to: the number of the season
 * its first game was played in, when the administrator numbered that season.
 * A name with no game, or one whose season has no number, belongs to the
 * first season.
 */
export function firstSeasonOf(player: Pick<PlayerSummary, "firstPlayedOn">, seasons: readonly SeasonLook[]): number {
  const seasonId = player.firstPlayedOn ? seasonIdForDate(player.firstPlayedOn) : null;
  const look = seasonId ? seasons.find((season) => season.id === seasonId) : null;
  return look?.number ?? FIRST_SEASON;
}

/**
 * The card of a name nobody has claimed yet: what the pod alone knows about
 * it. `record` is its record in this pod, `trophies` how many it earned here
 * and `points` the trophy points it counts for here. `season` is the number
 * of the season the name first played in, shown on its set symbol.
 */
export function unclaimedPlayerCard(
  player: Pick<PlayerSummary, "name">,
  record: PlayerRecord | null,
  trophies: number,
  points: number,
  accent: PodAccent,
  season: number = FIRST_SEASON,
): PlayerCardView {
  return {
    claimed: false,
    title: `${player.name}, the Unclaimed`,
    accountId: null,
    cost: { generic: levelFor(points), colors: [] },
    subtype: "Unknown",
    flavor: unclaimedFlavor(player.name),
    power: record?.wins ?? null,
    toughness: record?.games ?? null,
    trophies,
    art: "void",
    avatar: null,
    symbol: { kind: "core", season },
    frame: COLORLESS_FRAME,
    accent,
  };
}

/**
 * The account's own card for My profile, drawn from the profile's facts and
 * from a card: the saved one, or the one still being edited.
 */
export function profilePlayerCard(
  profile: MeResponse,
  card: PlayerCard = profile.card,
  accent: PodAccent = "gold",
  identity: AccountIdentity | null = profile.identity,
): PlayerCardView {
  return accountPlayerCard(
    {
      identity: profile.identity,
      displayName: profile.user.name,
      experience: profile.experience,
      card: profile.card,
      trophies: profile.trophies,
      totals: profile.totals,
    },
    card,
    accent,
    identity,
  );
}

/** The facts an account's card is drawn from, wherever the account is shown. */
export type AccountCardFacts = {
  identity: AccountIdentity | null;
  /** The name the card falls back to while the account has no ID. */
  displayName: string;
  experience: number;
  card: PlayerCard;
  trophies: number;
  totals: PlayerRecord;
};

/**
 * An account's card from its facts, with the card and the identity they may
 * have changed in hand: the saved card, or the draft the tool is editing.
 */
export function accountPlayerCard(
  facts: AccountCardFacts,
  card: PlayerCard = facts.card,
  accent: PodAccent = "gold",
  identity: AccountIdentity | null = facts.identity,
): PlayerCardView {
  const level = levelFor(facts.experience);
  const colors = orderedColors(card.colors);
  return {
    claimed: true,
    title: identity ? titleForAccountId(identity.accountId) : facts.displayName,
    accountId: identity ? accountIdForDisplay(identity.accountId) : null,
    cost: { generic: level, colors },
    subtype: titleFor(level),
    flavor: card.flavor,
    power: facts.totals.wins,
    toughness: facts.totals.games,
    trophies: facts.trophies,
    art: card.art,
    avatar: cardParts(card),
    symbol: {
      kind: "expansion",
      symbol: expansionSymbolFor(identity?.accountId ?? facts.displayName),
    },
    frame: frameFor(colors),
    accent,
  };
}

/** The card a public profile shows: its level, title and lifetime facts come from the profile. */
export function publicProfilePlayerCard(
  profile: PublicProfile,
  accent: PodAccent = "gold",
): PlayerCardView {
  return accountPlayerCard(
    {
      identity: profile.identity,
      displayName: profile.identity.displayName,
      experience: profile.progress.points,
      card: profile.card,
      trophies: profile.progress.trophies,
      totals: profile.totals,
    },
    profile.card,
    accent,
    profile.identity,
  );
}

const COLOR_NAMES: Readonly<Record<ManaColor, string>> = {
  W: "white",
  U: "blue",
  B: "black",
  R: "red",
  G: "green",
};

/** How a mana cost is read out: "3, white and blue", "2" or "white". */
export function manaCostLabel(cost: PlayerCardView["cost"]): string {
  const parts: string[] = [];
  if (cost.generic > 0 || cost.colors.length === 0) parts.push(String(cost.generic));
  parts.push(...cost.colors.map((color) => `${COLOR_NAMES[color]} mana`));
  return parts.join(", ");
}

/** The collector line: how many trophies the card's owner has earned. */
export function trophyLine(trophies: number): string {
  if (trophies === 0) return "No trophies yet";
  return `${trophies.toLocaleString("en-US")} ${trophies === 1 ? "trophy" : "trophies"}`;
}

/** How a card's stats are read out: "4 wins in 17 games". */
export function statsLabel(power: number | null, toughness: number | null): string {
  if (power === null || toughness === null) return "record not read yet";
  return `${power} ${power === 1 ? "win" : "wins"} in ${toughness} ${toughness === 1 ? "game" : "games"}`;
}

/** One sentence that says everything the card prints, for anyone who hears the page. */
export function playerCardLabel(view: PlayerCardView): string {
  const stats = statsLabel(view.power, view.toughness);
  const trophies = view.trophies === 0 ? "no trophies" : trophyLine(view.trophies).toLowerCase();
  const identity = view.accountId ? ` (${view.accountId})` : "";
  return `${view.claimed ? "Player card" : "Unclaimed player card"} for ${view.title}${identity}: mana cost ${manaCostLabel(view.cost)}, Creature — ${view.subtype}, ${stats}, ${trophies}${view.flavor ? `, flavor text: ${view.flavor}` : ""}`;
}

/** The flavor text of a name still to be claimed, each line a small joke about the game. */
export const UNCLAIMED_FLAVOR: readonly string[] = [
  "Enters the battlefield unclaimed and stays that way until someone follows a personal link.",
  "Summoning sick since its first game night. A personal link is the only cure.",
  "Loyal to no deck, sleeveless in the binder of history.",
  "Rumor says it taps for mana. Nobody has claimed it long enough to find out.",
  "The command zone keeps a chair with this name on it. Nobody has sat down yet.",
];

/** The line a name still to be claimed carries, rolled once from the name itself. */
export function unclaimedFlavor(name: string): string {
  const roll = hashUnit(seedHash(`unclaimed:${name}`), 3);
  return UNCLAIMED_FLAVOR[Math.floor(roll * UNCLAIMED_FLAVOR.length)] ?? UNCLAIMED_FLAVOR[0]!;
}
