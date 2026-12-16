/**
 * The demonstration pod. It is fixed data in the API's shape, so the demo page
 * runs through the same components as a real pod and always looks the same.
 */
import type { CommanderCard, FlavorTag, GameAward, GameRecord, ManaColor, PlayerSummary, PodSummary } from "@shared/api";
import { DEFAULT_POD_SKIN, EMPTY_BANNER } from "@shared/api";
import { computeDemoTrophies } from "@/lib/demo-trophies";

function card(
  id: string,
  name: string,
  colorIdentity: ManaColor[],
  manaCost: string,
  setCode: string,
  setName: string,
  scryfallUri: string,
): CommanderCard {
  return {
    id,
    name,
    colorIdentity,
    manaCost,
    typeLine: null,
    imageUrl: null,
    scryfallUri,
    artist: null,
    setCode,
    setName,
  };
}

export const DEMO_POD: PodSummary = {
  slug: "demo",
  name: "Thursday Night Pod",
  tagline: "Commander games, recorded by hand after play",
  isPrivate: false,
  seasonIds: ["2026-09", "2026-05", "2026-01", "2025-09", "2025-05", "2025-01"],
  skin: DEFAULT_POD_SKIN,
};

// The sample cards carry the address of their page on scryfall.com, so the demo
// shows the same links a real pod does. Edgar Markov's page is his original printing.
const EDGAR = card(
  "demo-edgar",
  "Edgar Markov",
  ["W", "B", "R"],
  "{3}{W}{B}{R}",
  "voc",
  "Innistrad: Crimson Vow Commander",
  "https://scryfall.com/card/c17/36/edgar-markov?utm_source=api",
);
const KRENKO = card(
  "demo-krenko",
  "Krenko, Mob Boss",
  ["R"],
  "{2}{R}{R}",
  "m13",
  "Magic 2013",
  "https://scryfall.com/card/m13/138/krenko-mob-boss?utm_source=api",
);
const ATRAXA = card(
  "demo-atraxa",
  "Atraxa, Praetors' Voice",
  ["W", "U", "B", "G"],
  "{2}{W}{U}{B}{G}",
  "c16",
  "Commander 2016",
  "https://scryfall.com/card/c16/28/atraxa-praetors-voice?utm_source=api",
);
const TALRAND = card(
  "demo-talrand",
  "Talrand, Sky Summoner",
  ["U"],
  "{2}{U}{U}",
  "m13",
  "Magic 2013",
  "https://scryfall.com/card/m13/72/talrand-sky-summoner?utm_source=api",
);
const MEREN = card(
  "demo-meren",
  "Meren of Clan Nel Toth",
  ["B", "G"],
  "{2}{B}{G}",
  "c15",
  "Commander 2015",
  "https://scryfall.com/card/c15/49/meren-of-clan-nel-toth?utm_source=api",
);
const RHYS = card(
  "demo-rhys",
  "Rhys the Redeemed",
  ["G", "W"],
  "{G/W}",
  "shm",
  "Shadowmoor",
  "https://scryfall.com/card/shm/237/rhys-the-redeemed?utm_source=api",
);
const KENRITH = card(
  "demo-kenrith",
  "Kenrith, the Returned King",
  ["W", "U", "B", "R", "G"],
  "{4}{W}",
  "eld",
  "Throne of Eldraine",
  "https://scryfall.com/card/eld/303/kenrith-the-returned-king?utm_source=api",
);
const WINOTA = card(
  "demo-winota",
  "Winota, Joiner of Forces",
  ["W", "R"],
  "{2}{R}{W}",
  "iko",
  "Ikoria: Lair of Behemoths",
  "https://scryfall.com/card/iko/216/winota-joiner-of-forces?utm_source=api",
);
const KESS = card(
  "demo-kess",
  "Kess, Dissident Mage",
  ["U", "B", "R"],
  "{1}{U}{B}{R}",
  "c17",
  "Commander 2017",
  "https://scryfall.com/card/c17/39/kess-dissident-mage?utm_source=api",
);
const OMNATH = card(
  "demo-omnath",
  "Omnath, Locus of Creation",
  ["W", "U", "R", "G"],
  "{1}{G}{W}{U}{R}",
  "znr",
  "Zendikar Rising",
  "https://scryfall.com/card/znr/232/omnath-locus-of-creation?utm_source=api",
);
const ZUR = card(
  "demo-zur",
  "Zur the Enchanter",
  ["W", "U", "B"],
  "{1}{W}{U}{B}",
  "csp",
  "Coldsnap",
  "https://scryfall.com/card/csp/135/zur-the-enchanter?utm_source=api",
);

export const DEMO_PLAYERS: PlayerSummary[] = [
  {
    id: "alex",
    name: "Alex",
    commander: EDGAR,
    claimed: true,
    tagline: "The family that drains together stays together.",
    accent: "red",
    banner: { scene: "swamp", character: "vampire", commanders: [EDGAR, KENRITH] },
  },
  {
    id: "sam",
    name: "Sam",
    commander: KRENKO,
    claimed: false,
    tagline: null,
    accent: null,
    banner: { scene: "city", character: "goblin", commanders: [KRENKO] },
  },
  {
    id: "priya",
    name: "Priya",
    commander: ATRAXA,
    claimed: true,
    tagline: "Counters are a love language.",
    accent: "green",
    banner: { scene: "island", character: "wizard", commanders: [ATRAXA, ZUR, OMNATH] },
  },
  // Jordan has chosen nothing: the blank slate stands in, and the scene and commanders follow the games.
  { id: "jordan", name: "Jordan", commander: TALRAND, claimed: false, tagline: null, accent: null, banner: EMPTY_BANNER },
  {
    id: "maya",
    name: "Maya",
    commander: MEREN,
    claimed: false,
    tagline: null,
    accent: null,
    banner: { scene: "forest", character: "zombie", commanders: [MEREN] },
  },
  {
    id: "theo",
    name: "Theo",
    commander: RHYS,
    claimed: false,
    tagline: null,
    accent: null,
    banner: { scene: "plains", character: "knight", commanders: [RHYS] },
  },
];

const COMMANDERS: Record<string, CommanderCard> = {
  alex: EDGAR,
  sam: KRENKO,
  priya: ATRAXA,
  jordan: TALRAND,
  maya: MEREN,
  theo: RHYS,
};

function award(trophyId: string, owner: GameAward["owner"], playerId: string | null, tier = 0): GameAward {
  return { trophyId, owner, playerId, tier };
}

type DemoGameInput = {
  date: string;
  winner: string;
  others: string[];
  flavor?: FlavorTag[];
  howWon?: string;
  oneSidedness?: number;
  notes?: string;
  /** The turn the game ended on. Omit for the generated value; null marks an older game with no turn. */
  turnCount?: number | null;
  /** The bracket the table played at. Omit for the generated value; null marks an older game without one. */
  bracket?: number | null;
  /** The trophies the game earned or raised. Most demo games have none. */
  awards?: GameAward[];
  /** A commander this player used instead of their usual one. */
  commanders?: Partial<Record<string, CommanderCard>>;
};

/**
 * The brackets the demo's recent games were played at, repeated in order. They
 * sit between the whole brackets, as real tables do, and mix every bracket, so
 * the pod record's average has something to show and the statistics page has a
 * distribution to draw.
 */
const DEMO_BRACKETS = [2.4, 3.1, 3.6, 4.2, 2.8, 1.9, 4.7, 3.3, 5, 2.6] as const;

function buildGames(
  prefix: string,
  inputs: readonly DemoGameInput[],
  brackets: "generated" | "none" = "generated",
): GameRecord[] {
  return inputs.map((input, index) => {
    const table = [input.winner, ...input.others].map((playerId) => ({
      playerId,
      commander: input.commanders?.[playerId] ?? COMMANDERS[playerId] ?? null,
    }));

    const generatedBracket = brackets === "none" ? null : (DEMO_BRACKETS[index % DEMO_BRACKETS.length] ?? 3);

    return {
      id: `${prefix}-${String(index + 1).padStart(2, "0")}`,
      playedOn: input.date,
      createdAt: `${input.date}T${input.date.startsWith("2026-12") ? "22" : "20"}:00:00.000Z`,
      winnerId: input.winner,
      table,
      flavor: input.flavor ?? [],
      howWon: input.howWon ?? null,
      oneSidedness: input.oneSidedness ?? null,
      notes: input.notes ?? null,
      turnCount: input.turnCount === undefined ? 5 + ((index * 5) % 10) : input.turnCount,
      bracket: input.bracket === undefined ? generatedBracket : input.bracket,
      awards: input.awards ?? [],
    };
  });
}

const DEMO_GAME_SEEDS: GameRecord[] = [
  ...buildGames("s12", [
    { date: "2026-09-03", winner: "priya", others: ["alex", "sam", "maya"], howWon: "Poison counters", oneSidedness: 3 },
    {
      date: "2026-09-10",
      winner: "alex",
      others: ["jordan", "theo", "sam"],
      flavor: ["One-sided win"],
      howWon: "Vampires went wide by turn six",
      oneSidedness: 4,
    },
    {
      date: "2026-09-17",
      winner: "sam",
      others: ["maya", "priya", "theo"],
      flavor: ["Turn 1 Sol Ring"],
      howWon: "Goblins, one turn after the Sol Ring",
      oneSidedness: 5,
      bracket: 5,
      notes: "The Sol Ring came off a turn one gamble and never stopped paying.",
    },
    { date: "2026-09-24", winner: "priya", others: ["jordan", "alex", "maya"], howWon: "Commander damage", oneSidedness: 2 },
    {
      date: "2026-10-01",
      winner: "maya",
      others: ["theo", "sam", "alex"],
      howWon: "Grinded out the long game",
      oneSidedness: 2,
      notes: "Ninety minutes, and the last two turns were all Meren.",
    },
    { date: "2026-10-08", winner: "alex", others: ["sam", "priya", "jordan"], howWon: "Drain", oneSidedness: 3 },
    {
      date: "2026-10-15",
      winner: "priya",
      others: ["theo", "maya", "alex"],
      flavor: ["Turn 1 Sol Ring"],
      howWon: "Proliferate ran away",
      oneSidedness: 5,
    },
    { date: "2026-10-22", winner: "jordan", others: ["priya", "sam", "theo"], howWon: "Drakes and counterspells", oneSidedness: 2 },
    {
      date: "2026-10-29",
      winner: "sam",
      others: ["alex", "maya", "jordan"],
      flavor: ["One-sided win"],
      howWon: "Twenty goblins on turn seven",
      oneSidedness: 4,
    },
    { date: "2026-11-05", winner: "priya", others: ["sam", "jordan", "theo"], howWon: "Commander damage", oneSidedness: 3 },
    { date: "2026-11-12", winner: "maya", others: ["alex", "theo", "sam"], howWon: "Reanimation", oneSidedness: 2 },
    { date: "2026-11-19", winner: "alex", others: ["priya", "maya", "jordan"], howWon: "Drain", oneSidedness: 3 },
    {
      date: "2026-11-26",
      winner: "theo",
      others: ["sam", "priya", "alex"],
      howWon: "Tokens, then more tokens",
      oneSidedness: 1,
      bracket: 1,
      notes: "Thanksgiving game. Everyone brought dessert and nobody brought removal.",
    },
    {
      date: "2026-12-03",
      winner: "sam",
      others: ["theo", "maya", "priya"],
      flavor: ["Turn 1 Sol Ring"],
      howWon: "Goblins on turn five",
      oneSidedness: 5,
    },
    { date: "2026-12-07", winner: "maya", others: ["priya", "jordan", "alex"], howWon: "Commander damage", oneSidedness: 2 },
    { date: "2026-12-09", winner: "sam", others: ["alex", "jordan", "maya"], howWon: "Goblins, eventually", oneSidedness: 2 },
    {
      date: "2026-12-11",
      winner: "alex",
      others: ["jordan", "theo", "sam"],
      flavor: ["One-sided win"],
      howWon: "Vampires never let up",
      oneSidedness: 4,
    },
    {
      date: "2026-12-14",
      winner: "priya",
      others: ["alex", "sam", "maya"],
      howWon: "Poison counters",
      oneSidedness: 3,
      notes: "The last game of the night, and the fastest one.",
      awards: [award("the-99", "pod", null), award("grinder", "player", "priya")],
    },
  ]),
  ...buildGames("s11", [
    {
      date: "2026-05-07",
      winner: "alex",
      others: ["sam", "jordan", "maya"],
      howWon: "Drain",
      oneSidedness: 3,
      turnCount: null,
      awards: [award("rule-0", "pod", null), award("first-win", "player", "alex"), award("saga", "pod", null)],
    },
    { date: "2026-05-21", winner: "priya", others: ["alex", "theo", "sam"], howWon: "Commander damage", oneSidedness: 2 },
    { date: "2026-06-04", winner: "maya", others: ["priya", "jordan", "theo"], howWon: "Reanimation", oneSidedness: 3 },
    {
      date: "2026-06-18",
      winner: "sam",
      others: ["alex", "maya", "jordan"],
      flavor: ["Turn 1 Sol Ring"],
      howWon: "Goblins on turn six",
      oneSidedness: 4,
    },
    { date: "2026-07-02", winner: "priya", others: ["sam", "theo", "maya"], howWon: "Proliferate", oneSidedness: 2 },
    { date: "2026-07-16", winner: "alex", others: ["jordan", "sam", "theo"], howWon: "Drain", oneSidedness: 3 },
    { date: "2026-07-30", winner: "jordan", others: ["maya", "priya", "alex"], howWon: "Counterspells", oneSidedness: 1 },
    {
      date: "2026-08-13",
      winner: "priya",
      others: ["jordan", "theo", "sam"],
      flavor: ["One-sided win"],
      howWon: "Poison counters",
      oneSidedness: 4,
    },
    { date: "2026-08-27", winner: "theo", others: ["alex", "maya", "priya"], howWon: "Tokens at dawn", oneSidedness: 2 },
  ]),
  ...buildGames("s12b", [
    {
      date: "2026-11-22",
      winner: "priya",
      others: ["alex", "sam", "jordan", "maya", "theo"],
      howWon: "The whole table fell to poison",
      oneSidedness: 3,
      turnCount: 12,
      notes: "Every seat at one table, and Atraxa outlasted all of it.",
    },
  ]),
  ...buildGames("s12c", [
    {
      date: "2026-12-15",
      winner: "sam",
      others: ["priya", "alex", "maya"],
      flavor: ["Turn 1 Sol Ring"],
      howWon: "Goblins, then dragons",
      oneSidedness: 4,
      turnCount: 14,
      commanders: { sam: WINOTA, priya: OMNATH },
      notes: "Sam borrowed two decks and made both of them look unfair.",
    },
    {
      date: "2026-12-15",
      winner: "sam",
      others: ["jordan", "theo", "priya"],
      howWon: "A counterspell war that Sam won",
      oneSidedness: 2,
      turnCount: 9,
      commanders: { sam: KESS },
    },
    {
      date: "2026-12-15",
      winner: "sam",
      others: ["alex", "maya", "theo"],
      howWon: "The king returned",
      oneSidedness: 3,
      turnCount: 11,
      commanders: { sam: KENRITH },
      notes: "The last game of the year, and the longest good night.",
    },
  ]),
  ...buildGames("s09h", [
    {
      date: "2025-11-15",
      winner: "alex",
      others: ["priya", "sam", "jordan"],
      howWon: "Vampires before blockers",
      oneSidedness: 4,
      turnCount: 9,
    },
    {
      date: "2025-11-15",
      winner: "maya",
      others: ["priya", "sam", "theo"],
      howWon: "Meren ground it out",
      oneSidedness: 2,
      turnCount: 12,
    },
    {
      date: "2025-11-15",
      winner: "theo",
      others: ["priya", "sam", "alex"],
      howWon: "Tokens at the last moment",
      oneSidedness: 3,
      turnCount: 13,
      notes: "Three games, three winners, one long Saturday.",
    },
  ], "none"),
  ...buildGames("s07", [
    {
      date: "2025-02-06",
      winner: "jordan",
      others: ["priya", "sam", "maya"],
      howWon: "Drakes in the long game",
      oneSidedness: 2,
      turnCount: 10,
    },
    {
      date: "2025-06-12",
      winner: "maya",
      others: ["priya", "sam", "alex"],
      howWon: "Reanimation, eventually",
      oneSidedness: 3,
      turnCount: 12,
    },
    {
      date: "2026-02-19",
      winner: "alex",
      others: ["priya", "sam", "theo"],
      howWon: "Zur found the answer",
      oneSidedness: 4,
      turnCount: 11,
      commanders: { alex: ZUR },
      notes: "Alex's first game with Zur, and the table still talks about it.",
    },
  ], "none"),
];

/** The trophies the demo's own games support, with the games that completed each step. */
export const DEMO_TROPHY_DATA = computeDemoTrophies(DEMO_PLAYERS, DEMO_GAME_SEEDS);

/** The same games with the badges the trophy rules put on them. */
export const DEMO_GAMES: GameRecord[] = DEMO_GAME_SEEDS.map((game) => ({
  ...game,
  awards: DEMO_TROPHY_DATA.awardsByGame.get(game.id) ?? [],
}));

/** The demonstration keeps one held NEW mark so the state is always visible. */
export const DEMO_UNSEEN_GAME_ID = "s12-18";

export const DEMO_UNSEEN_WINNER_ID = "priya";

/**
 * Sample data: the demo pod is not on the real leaderboard, so its place and
 * the number of pods ranked are made up to show the cell.
 */
export const DEMO_LEADERBOARD_PLACE = { rank: 2, pods: 14 };
