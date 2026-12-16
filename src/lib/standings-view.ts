/**
 * The wording of the standings board: its name, what a screen reader calls its
 * table, and the sentence behind the question mark on the Rank column.
 */

/** The board's name, and the anchor the pod page's menu uses for it. */
export const STANDINGS_NAME = "Leaderboard";

/** The card behind the Rank column's question mark. Two plain sentences. */
export const RANKING_HINT =
  "Players are ranked by the Wilson score, a careful estimate of their win rate that gives a short record less credit. That way a strong start cannot outrank a longer record.";

/** What a screen reader calls the table, such as "Leaderboard for every season". */
export function standingsCaption(allTime: boolean): string {
  return `${STANDINGS_NAME} for ${allTime ? "every season" : "this season"}`;
}
