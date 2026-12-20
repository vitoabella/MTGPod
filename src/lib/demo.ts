/**
 * The demonstration pod. It is fixed data in the API's shape, so the demo page
 * runs through the same components as a real pod and always looks the same.
 */
import type { CommanderCard, GameAward, GameRecord, ManaColor, PlayerSummary, PodSummary } from "@shared/api";
import { DEFAULT_POD_SKIN } from "@shared/api";
import { progressFor } from "@shared/level";
import { computePlayerOverview } from "@shared/stats";
import { DEFAULT_POD_TIME_ZONE } from "@shared/time-zone";
import { computeDemoTrophies } from "@/lib/demo-trophies";

/**
 * A sample card. It carries the addresses Scryfall gives for a real printing
 * of the card, so the demo shows the same picture and the same art a real pod
 * does; its own id stays a sample id.
 */
function card(
  id: string,
  scryfallId: string,
  name: string,
  colorIdentity: ManaColor[],
  manaCost: string,
  typeLine: string,
  setCode: string,
  setName: string,
  artist: string,
  scryfallUri: string,
  stamp: number,
): CommanderCard {
  const printing = `front/${scryfallId[0]}/${scryfallId[1]}/${scryfallId}.jpg?${stamp}`;
  return {
    id,
    name,
    colorIdentity,
    manaCost,
    typeLine,
    imageUrl: `https://cards.scryfall.io/small/${printing}`,
    artUrl: `https://cards.scryfall.io/art_crop/${printing}`,
    scryfallUri,
    artist,
    setCode,
    setName,
  };
}

export const DEMO_POD: PodSummary = {
  // A pod's name follows the same rules as a real one's, so the demo shows the shape every pod has.
  name: "Thursday_Night#Pod",
  tagline: "Commander games, recorded by hand after play",
  isPrivate: false,
  seasonIds: ["2026-09", "2026-05", "2026-01", "2025-09", "2025-05", "2025-01"],
  skin: DEFAULT_POD_SKIN,
  banner: { scene: "city" },
  timeZone: DEFAULT_POD_TIME_ZONE,
  deletion: null,
};

// The sample cards carry the address of their page on scryfall.com, so the demo
// shows the same links a real pod does, and the pictures of that same printing.
const EDGAR = card(
  "demo-edgar",
  "8d94b8ec-ecda-43c8-a60e-1ba33e6a54a4",
  "Edgar Markov",
  ["W", "B", "R"],
  "{3}{W}{B}{R}",
  "Legendary Creature — Vampire Knight",
  "c17",
  "Commander 2017",
  "Volkan Baǵa",
  "https://scryfall.com/card/c17/36/edgar-markov?utm_source=api",
  1783935938,
);
const KRENKO = card(
  "demo-krenko",
  "aa078518-0ce2-4c6f-9061-aa7e22ed7493",
  "Krenko, Mob Boss",
  ["R"],
  "{2}{R}{R}",
  "Legendary Creature — Goblin Warrior",
  "m13",
  "Magic 2013",
  "Karl Kopinski",
  "https://scryfall.com/card/m13/138/krenko-mob-boss?utm_source=api",
  1783940482,
);
const ATRAXA = card(
  "demo-atraxa",
  "c34ae834-775e-447a-a330-0270c227c667",
  "Atraxa, Praetors' Voice",
  ["W", "U", "B", "G"],
  "{2}{W}{U}{B}{G}",
  "Legendary Creature — Phyrexian Angel Horror",
  "c16",
  "Commander 2016",
  "Victor Adame Minguez",
  "https://scryfall.com/card/c16/28/atraxa-praetors-voice?utm_source=api",
  1783937085,
);
const TALRAND = card(
  "demo-talrand",
  "bc1a6867-921d-4912-afae-c3c445ad81e7",
  "Talrand, Sky Summoner",
  ["U"],
  "{2}{U}{U}",
  "Legendary Creature — Merfolk Wizard",
  "m13",
  "Magic 2013",
  "Svetlin Velinov",
  "https://scryfall.com/card/m13/72/talrand-sky-summoner?utm_source=api",
  1783940501,
);
const MEREN = card(
  "demo-meren",
  "f43bf91d-bc08-417f-a549-64919c24052a",
  "Meren of Clan Nel Toth",
  ["B", "G"],
  "{2}{B}{G}",
  "Legendary Creature — Human Shaman",
  "c15",
  "Commander 2015",
  "Mark Winters",
  "https://scryfall.com/card/c15/49/meren-of-clan-nel-toth?utm_source=api",
  1783938107,
);
const RHYS = card(
  "demo-rhys",
  "59327a58-cd41-479c-81c7-31c9d3b29508",
  "Rhys the Redeemed",
  ["G", "W"],
  "{G/W}",
  "Legendary Creature — Elf Warrior",
  "shm",
  "Shadowmoor",
  "Steve Prescott",
  "https://scryfall.com/card/shm/237/rhys-the-redeemed?utm_source=api",
  1783942715,
);
const KENRITH = card(
  "demo-kenrith",
  "56c1227e-bea7-47cb-bbec-389a3d585af5",
  "Kenrith, the Returned King",
  ["W", "U", "B", "R", "G"],
  "{4}{W}",
  "Legendary Creature — Human Noble",
  "eld",
  "Throne of Eldraine",
  "Kieran Yanner",
  "https://scryfall.com/card/eld/303/kenrith-the-returned-king?utm_source=api",
  1783932556,
);
const WINOTA = card(
  "demo-winota",
  "5dd13a6c-23d3-44ce-a628-cb1c19d777c4",
  "Winota, Joiner of Forces",
  ["W", "R"],
  "{2}{R}{W}",
  "Legendary Creature — Human Warrior",
  "iko",
  "Ikoria: Lair of Behemoths",
  "Magali Villeneuve",
  "https://scryfall.com/card/iko/216/winota-joiner-of-forces?utm_source=api",
  1783931014,
);
const KESS = card(
  "demo-kess",
  "01711ff6-475c-48c4-91f4-438433f88a95",
  "Kess, Dissident Mage",
  ["U", "B", "R"],
  "{1}{U}{B}{R}",
  "Legendary Creature — Human Wizard",
  "c17",
  "Commander 2017",
  "Izzy",
  "https://scryfall.com/card/c17/39/kess-dissident-mage?utm_source=api",
  1783935936,
);
const OMNATH = card(
  "demo-omnath",
  "4e4fb50c-a81f-44d3-93c5-fa9a0b37f617",
  "Omnath, Locus of Creation",
  ["W", "U", "R", "G"],
  "{1}{G}{W}{U}{R}",
  "Legendary Creature — Elemental",
  "znr",
  "Zendikar Rising",
  "Chris Rahn",
  "https://scryfall.com/card/znr/232/omnath-locus-of-creation?utm_source=api",
  1783929320,
);
const ZUR = card(
  "demo-zur",
  "4b1255e9-c0b8-4757-a857-b27a99dd4930",
  "Zur the Enchanter",
  ["W", "U", "B"],
  "{1}{W}{U}{B}",
  "Legendary Creature — Human Wizard",
  "csp",
  "Coldsnap",
  "Pete Venters",
  "https://scryfall.com/card/csp/135/zur-the-enchanter?utm_source=api",
  1783943320,
);

// A player card belongs to an account, so only a claimed name carries one.
// Jordan has claimed nothing: a shadow stands in the banner, and the card
// that opens from the name is the Unclaimed one.
// The levels and the cards' other facts arrive below, once the sample trophies
// have been worked out.
const DEMO_ROSTER: PlayerSummary[] = [
  {
    id: "alex",
    name: "Alex",
    commander: EDGAR,
 decks: [],
    claimed: true,
    tagline: "The family that drains together stays together.",
    accent: "red",
    card: {
      body: "slim",
      hair: "long",
      skin: "pale",
      art: "swamp",
      colors: ["W", "B", "R"],
      flavor: "Dinner is served at sundown, and you are the main course.",
    },
    progress: null,
  },
  {
    id: "sam",
    name: "Sam",
    commander: KRENKO,
 decks: [],
    claimed: true,
    tagline: null,
    accent: null,
    card: {
      body: "short",
      hair: "spiky",
      skin: "green",
      art: "mountain",
      colors: ["R"],
      flavor: "If one goblin is a problem, twenty are a solution.",
    },
    progress: null,
  },
  {
    id: "priya",
    name: "Priya",
    commander: ATRAXA,
 decks: [],
    claimed: true,
    tagline: "Counters are a love language.",
    accent: "green",
    card: {
      body: "sturdy",
      hair: "bun",
      skin: "brown",
      art: "plains",
      colors: ["W", "U", "B", "G"],
      flavor: "Four colors, one plan, and it is always proliferate.",
    },
    progress: null,
  },
  {
    id: "jordan",
    name: "Jordan",
    commander: TALRAND,
 decks: [],
    claimed: false,
    tagline: null,
    accent: null,
    card: null,
    progress: null,
  },
  {
    id: "maya",
    name: "Maya",
    commander: MEREN,
 decks: [],
    claimed: true,
    tagline: null,
    accent: null,
    card: {
      body: "sturdy",
      hair: "curly",
      skin: "sage",
      art: "forest",
      colors: ["B", "G"],
      flavor: "Death is a revolving door, and I hold the keys.",
    },
    progress: null,
  },
  {
    id: "theo",
    name: "Theo",
    commander: RHYS,
 decks: [],
    claimed: true,
    tagline: null,
    accent: null,
    card: {
      body: "broad",
      hair: "short",
      skin: "tan",
      art: "city",
      colors: ["G", "W"],
      flavor: "One token at a time, until the table is mine.",
    },
    progress: null,
  },
];

/** Sample account IDs for the demo's accounts. Jordan has claimed nothing, so has none. */
const DEMO_ACCOUNT_IDS: Record<string, string> = {
  alex: "Alex#the_Vampire",
  sam: "Sam#goblin",
  priya: "Priya#the_Archivist",
  maya: "Maya#meren",
  theo: "Theo#rhys",
};

/** The display names of the demo's accounts, which are the titles of their player cards. */
const DEMO_DISPLAY_NAMES: Record<string, string> = {
  alex: "Alex",
  sam: "Sam",
  priya: "Priya",
  maya: "Maya",
  theo: "Theo",
};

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
  /** The player who had a turn 1 Sol Ring in this game. Omit for a game without one. */
  solRing?: string;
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
      turnOneSolRing: input.solRing === playerId,
    }));

    const generatedBracket = brackets === "none" ? null : (DEMO_BRACKETS[index % DEMO_BRACKETS.length] ?? 3);

    return {
      id: `${prefix}-${String(index + 1).padStart(2, "0")}`,
      playedOn: input.date,
      createdAt: `${input.date}T${input.date.startsWith("2026-12") ? "22" : "20"}:00:00.000Z`,
      winnerId: input.winner,
      table,
      flavor: [],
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
      howWon: "Vampires went wide by turn six",
      oneSidedness: 4,
    },
    {
      date: "2026-09-17",
      winner: "sam",
      others: ["maya", "priya", "theo"],
      solRing: "sam",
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
      solRing: "priya",
      howWon: "Proliferate ran away",
      oneSidedness: 5,
    },
    { date: "2026-10-22", winner: "jordan", others: ["priya", "sam", "theo"], howWon: "Drakes and counterspells", oneSidedness: 2 },
    {
      date: "2026-10-29",
      winner: "sam",
      others: ["alex", "maya", "jordan"],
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
      solRing: "sam",
      howWon: "Goblins on turn five",
      oneSidedness: 5,
    },
    { date: "2026-12-07", winner: "maya", others: ["priya", "jordan", "alex"], howWon: "Commander damage", oneSidedness: 2 },
    { date: "2026-12-09", winner: "sam", others: ["alex", "jordan", "maya"], howWon: "Goblins, eventually", oneSidedness: 2 },
    {
      date: "2026-12-11",
      winner: "alex",
      others: ["jordan", "theo", "sam"],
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
      solRing: "sam",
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
      solRing: "sam",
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
export const DEMO_TROPHY_DATA = computeDemoTrophies(DEMO_ROSTER, DEMO_GAME_SEEDS);

/**
 * The demo's roster with each claimed name's level, title and experience, from
 * the sample trophy points its games support, and with the other facts of its
 * player card. Jordan carries none, because nobody has claimed the name.
 */
export const DEMO_PLAYERS: PlayerSummary[] = DEMO_ROSTER.map((player) => {
  if (!player.claimed) return { ...player, progress: null };
  // The demo pod is the only pod these accounts have a name in, so the record
  // and the trophies of a lifetime are the ones earned here.
  const record = computePlayerOverview(player, DEMO_ROSTER, DEMO_GAME_SEEDS);
  const trophies = DEMO_TROPHY_DATA.response.awards.filter(
    (award) => award.owner === "player" && award.playerId === player.id,
  ).length;
  return {
    ...player,
    progress: progressFor(DEMO_TROPHY_DATA.response.points.players[player.id] ?? 0, {
      accountId: DEMO_ACCOUNT_IDS[player.id] ?? null,
      displayName: DEMO_DISPLAY_NAMES[player.id] ?? player.name,
      games: record.games,
      wins: record.wins,
      trophies,
    }),
  };
});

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

/**
 * Sample data: where the demo pod would stand on each season's board of pods,
 * by season id. Like its place over every season, these are made up, so the
 * record's Among pods cell can be seen following the season; a season left
 * out has no place.
 */
export const DEMO_SEASON_PLACES: Readonly<Record<string, { rank: number; pods: number }>> = {
  "2026-09": { rank: 3, pods: 14 },
  "2026-05": { rank: 1, pods: 11 },
  "2026-01": { rank: 4, pods: 9 },
  "2025-09": { rank: 2, pods: 8 },
  "2025-05": { rank: 3, pods: 6 },
  "2025-01": { rank: 2, pods: 5 },
};
