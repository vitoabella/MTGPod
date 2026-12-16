/**
 * The demonstration pod. It is fixed data in the API's shape, so the demo page
 * runs through the same components as a real pod and always looks the same.
 */
import type { CommanderCard, FlavorTag, GameAward, GameRecord, ManaColor, PlayerSummary, PodSummary } from "@shared/api";

function card(id: string, name: string, colorIdentity: ManaColor[], manaCost: string): CommanderCard {
  return { id, name, colorIdentity, manaCost, typeLine: null, imageUrl: null, artist: null };
}

export const DEMO_POD: PodSummary = {
  slug: "demo",
  name: "Thursday Night Pod",
  tagline: "Commander games, recorded by hand after play",
  isPrivate: false,
  seasonIds: ["2026-09", "2026-05"],
};

const EDGAR = card("demo-edgar", "Edgar Markov", ["W", "B", "R"], "{3}{W}{B}{R}");
const KRENKO = card("demo-krenko", "Krenko, Mob Boss", ["R"], "{2}{R}{R}");
const ATRAXA = card("demo-atraxa", "Atraxa, Praetors' Voice", ["W", "U", "B", "G"], "{2}{W}{U}{B}{G}");
const TALRAND = card("demo-talrand", "Talrand, Sky Summoner", ["U"], "{2}{U}{U}");
const MEREN = card("demo-meren", "Meren of Clan Nel Toth", ["B", "G"], "{2}{B}{G}");
const RHYS = card("demo-rhys", "Rhys the Redeemed", ["G", "W"], "{G/W}");

export const DEMO_PLAYERS: PlayerSummary[] = [
  { id: "alex", name: "Alex", commander: EDGAR, claimed: true },
  { id: "sam", name: "Sam", commander: KRENKO, claimed: true },
  { id: "priya", name: "Priya", commander: ATRAXA, claimed: true },
  { id: "jordan", name: "Jordan", commander: TALRAND, claimed: false },
  { id: "maya", name: "Maya", commander: MEREN, claimed: false },
  { id: "theo", name: "Theo", commander: RHYS, claimed: false },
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
  /** The trophies the game earned or raised. Most demo games have none. */
  awards?: GameAward[];
};

function buildGames(prefix: string, inputs: readonly DemoGameInput[]): GameRecord[] {
  return inputs.map((input, index) => {
    const table = [input.winner, ...input.others].map((playerId) => ({
      playerId,
      commander: COMMANDERS[playerId] ?? null,
    }));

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
      awards: input.awards ?? [],
    };
  });
}

export const DEMO_GAMES: GameRecord[] = [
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
];

/** The demonstration keeps one held NEW mark so the state is always visible. */
export const DEMO_UNSEEN_GAME_ID = "s12-18";

export const DEMO_UNSEEN_WINNER_ID = "priya";
