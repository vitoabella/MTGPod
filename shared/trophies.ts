/**
 * The trophies MTGPod awards. This file is shared by the API and the web app:
 * the API awards trophies by the rules, and the web app shows them.
 *
 * The full decided list, with the rules in words, is in docs/achievements.md.
 * Only the trophies marked `built` are awarded and shown. The rest join later.
 */

export type TrophyOwner = "pod" | "player";

export type TrophyCategory =
  /** The pod's history together. */
  | "milestone"
  /** Different commanders, colors and tables. */
  | "variety"
  /** The roster as a group. */
  | "together"
  /** Games worth retelling. */
  | "moment"
  /** Wins or losses in a row. */
  | "streak"
  /** One player against the table. */
  | "domination"
  /** Commanders. */
  | "mastery";

export const TROPHY_CATEGORY_LABELS: Record<TrophyCategory, string> = {
  milestone: "Milestones",
  variety: "Variety",
  together: "Together",
  moment: "Moments",
  streak: "Streaks",
  domination: "Domination",
  mastery: "Commanders",
};

/** One step of a trophy. A higher step replaces the points of the lower one. */
export type TrophyTier = {
  /** What earns this step, in a few words, for example "50 games". */
  label: string;
  points: number;
};

export type TrophyDefinition = {
  id: string;
  name: string;
  owner: TrophyOwner;
  category: TrophyCategory;
  /** One sentence that says what the trophy rewards. */
  blurb: string;
  /** Lowest step first. */
  tiers: TrophyTier[];
  /** A secret trophy shows only a locked square until it is earned. */
  secret: boolean;
  /** False for a trophy that is decided but not awarded yet. */
  built: boolean;
};

export const TROPHIES: readonly TrophyDefinition[] = [
  // Pod trophies
  {
    id: "rule-0",
    name: "Rule 0",
    owner: "pod",
    category: "milestone",
    blurb: "The pod records its first game.",
    tiers: [{ label: "First game", points: 100 }],
    secret: false,
    built: true,
  },
  {
    id: "the-99",
    name: "The 99",
    owner: "pod",
    category: "milestone",
    blurb: "Games the pod has recorded, in every season.",
    tiers: [
      { label: "10 games", points: 200 },
      { label: "50 games", points: 500 },
      { label: "100 games", points: 800 },
      { label: "500 games", points: 2000 },
    ],
    secret: false,
    built: true,
  },
  {
    id: "elder-dragon",
    name: "Elder Dragon",
    owner: "pod",
    category: "milestone",
    blurb: "Seasons the pod has played in.",
    tiers: [
      { label: "5 seasons", points: 800 },
      { label: "10 seasons", points: 1200 },
    ],
    secret: false,
    built: true,
  },
  {
    id: "command-zone",
    name: "Command Zone",
    owner: "pod",
    category: "variety",
    blurb: "Different commanders played at the table.",
    tiers: [
      { label: "10 commanders", points: 300 },
      { label: "20 commanders", points: 500 },
      { label: "40 commanders", points: 800 },
      { label: "75 commanders", points: 1200 },
    ],
    secret: false,
    built: true,
  },
  {
    id: "wubrg",
    name: "WUBRG",
    owner: "pod",
    category: "variety",
    blurb: "One table whose commanders cover all five colors.",
    tiers: [{ label: "All five colors", points: 500 }],
    secret: false,
    built: true,
  },
  {
    id: "anyone-can-win",
    name: "Anyone Can Win",
    owner: "pod",
    category: "together",
    blurb: "In one season, every player on the roster wins a game.",
    tiers: [{ label: "A whole roster of winners", points: 800 }],
    secret: false,
    built: true,
  },
  {
    id: "arch-nemesis",
    name: "Arch Nemesis",
    owner: "pod",
    category: "together",
    blurb: "Two players keep sitting at the same table.",
    tiers: [
      { label: "10 games together", points: 300 },
      { label: "25 games together", points: 800 },
      { label: "50 games together", points: 1200 },
    ],
    secret: false,
    built: true,
  },
  {
    id: "hat-trick",
    name: "Hat Trick",
    owner: "pod",
    category: "together",
    blurb: "One day of play with several different winners.",
    tiers: [
      { label: "3 winners in a day", points: 300 },
      { label: "5 winners in a day", points: 500 },
    ],
    secret: false,
    built: true,
  },
  {
    id: "turn-1-sol-ring",
    name: "Turn 1 Sol Ring",
    owner: "pod",
    category: "moment",
    blurb: "Games flagged with a turn 1 Sol Ring.",
    tiers: [
      { label: "1 game", points: 300 },
      { label: "10 games", points: 800 },
      { label: "25 games", points: 1200 },
    ],
    secret: false,
    built: true,
  },
  {
    id: "blowout",
    name: "Blowout",
    owner: "pod",
    category: "moment",
    blurb: "Games that were one-sided wins.",
    tiers: [
      { label: "1 game", points: 300 },
      { label: "10 games", points: 800 },
    ],
    secret: false,
    built: true,
  },
  {
    id: "down-to-the-wire",
    name: "Down to the Wire",
    owner: "pod",
    category: "moment",
    blurb: "Games that went down to the last moment.",
    tiers: [
      { label: "1 game", points: 200 },
      { label: "10 games", points: 500 },
    ],
    secret: false,
    built: true,
  },
  {
    id: "saga",
    name: "Saga",
    owner: "pod",
    category: "moment",
    blurb: "Games with the story of the win written down.",
    tiers: [
      { label: "1 game", points: 100 },
      { label: "10 games", points: 300 },
      { label: "25 games", points: 500 },
      { label: "50 games", points: 800 },
    ],
    secret: false,
    built: true,
  },
  {
    id: "combo-off",
    name: "Combo Off",
    owner: "pod",
    category: "moment",
    blurb: "Games that ended on turn 7 or earlier.",
    tiers: [
      { label: "1 game", points: 500 },
      { label: "5 games", points: 800 },
    ],
    secret: false,
    built: true,
  },
  {
    id: "battlecruiser",
    name: "Battlecruiser",
    owner: "pod",
    category: "moment",
    blurb: "Games that ran to turn 15 or later.",
    tiers: [
      { label: "1 game", points: 300 },
      { label: "5 games", points: 500 },
    ],
    secret: false,
    built: true,
  },

  // Player trophies
  {
    id: "first-win",
    name: "First Win",
    owner: "player",
    category: "milestone",
    blurb: "The player's first win.",
    tiers: [{ label: "First win", points: 100 }],
    secret: false,
    built: true,
  },
  {
    id: "grinder",
    name: "Grinder",
    owner: "player",
    category: "milestone",
    blurb: "Games the player has sat down for, in every season.",
    tiers: [
      { label: "10 games", points: 200 },
      { label: "50 games", points: 500 },
      { label: "100 games", points: 800 },
      { label: "250 games", points: 1200 },
    ],
    secret: false,
    built: true,
  },
  {
    id: "winner",
    name: "Winner",
    owner: "player",
    category: "milestone",
    blurb: "Games the player has won.",
    tiers: [
      { label: "10 wins", points: 300 },
      { label: "25 wins", points: 500 },
      { label: "50 wins", points: 800 },
      { label: "100 wins", points: 1200 },
    ],
    secret: false,
    built: true,
  },
  {
    id: "on-a-roll",
    name: "On a Roll",
    owner: "player",
    category: "streak",
    blurb: "Wins in a row.",
    tiers: [
      { label: "3 in a row", points: 300 },
      { label: "5 in a row", points: 800 },
      { label: "10 in a row", points: 1200 },
    ],
    secret: false,
    built: true,
  },
  {
    id: "boogeyman",
    name: "Boogeyman",
    owner: "player",
    category: "domination",
    blurb: "In one season, the player beats every other player on the roster.",
    tiers: [{ label: "A whole roster beaten", points: 1200 }],
    secret: false,
    built: true,
  },
  {
    id: "archenemy",
    name: "Archenemy",
    owner: "player",
    category: "domination",
    blurb: "The player wins a game with everyone who played that season at the table.",
    tiers: [{ label: "The whole table at once", points: 800 }],
    secret: false,
    built: true,
  },
  {
    id: "the-general",
    name: "The General",
    owner: "player",
    category: "mastery",
    blurb: "Wins with a single commander.",
    tiers: [
      { label: "10 wins", points: 800 },
      { label: "25 wins", points: 1200 },
      { label: "50 wins", points: 2000 },
    ],
    secret: false,
    built: true,
  },
  {
    id: "brewer",
    name: "Brewer",
    owner: "player",
    category: "mastery",
    blurb: "Different commanders the player has won with.",
    tiers: [
      { label: "3 commanders", points: 200 },
      { label: "5 commanders", points: 300 },
      { label: "10 commanders", points: 800 },
      { label: "20 commanders", points: 1200 },
    ],
    secret: false,
    built: true,
  },
];

/** Every trophy that is awarded and shown, in display order: pod trophies first. */
export const BUILT_TROPHIES: readonly TrophyDefinition[] = TROPHIES.filter((trophy) => trophy.built);

export function trophyById(id: string): TrophyDefinition | undefined {
  return TROPHIES.find((trophy) => trophy.id === id);
}
