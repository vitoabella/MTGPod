/**
 * What the two figures beside the standings say: the most-paired pair's games
 * together out of the games of the period, and the line each figure falls back
 * to when there is nothing to show.
 */

export type PairFigure = {
  /** What stands in the large type, such as "13/22". */
  figure: string;
  /** The same figure in words for a screen reader, such as "13 of 22". */
  spoken: string;
  /** What the figure counts, such as "games together". */
  unit: string;
};

/**
 * The most-paired pair's games together out of the games of the period: a
 * season's games, or every game for All time. Read as "13 of 22 games together".
 */
export function pairFigure(gamesTogether: number, totalGames: number): PairFigure {
  return {
    figure: `${gamesTogether}/${totalGames}`,
    spoken: `${gamesTogether} of ${totalGames}`,
    unit: totalGames === 1 ? "game together" : "games together",
  };
}

/** The line under Most games together when no two players have shared a table. */
export function mostPairedEmpty(allTime: boolean): string {
  return allTime ? "No shared games yet." : "No shared games this season yet.";
}

/** The line under Top commander when no game has been won with a recorded commander. */
export function topCommanderEmpty(allTime: boolean): string {
  return allTime ? "No wins with a recorded commander." : "No wins with a recorded commander this season.";
}
