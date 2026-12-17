/**
 * The top commanders' winners.
 *
 * A commander stands on the podium for the wins of the card itself, whoever
 * piloted it. The shared statistics already list, for each commander, the
 * players who won with it in the period on show; this resolves those ids to
 * the pod's roster, in name order, and drops any id the roster no longer has.
 */
import type { PlayerSummary } from "@shared/api";
import type { CommanderLeader } from "@shared/stats";

export type PodiumLeader = {
  leader: CommanderLeader;
  /** The players who won while piloting this commander, by name. */
  winners: PlayerSummary[];
};

export function podiumWinners(
  leaders: readonly CommanderLeader[],
  players: readonly PlayerSummary[],
): PodiumLeader[] {
  const byName = (first: PlayerSummary, second: PlayerSummary) => first.name.localeCompare(second.name);

  return leaders.map((leader) => ({
    leader,
    winners: leader.playerIds
      .flatMap((id) => {
        const player = players.find((candidate) => candidate.id === id);
        return player ? [player] : [];
      })
      .sort(byName),
  }));
}
