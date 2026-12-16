/**
 * The API names problems with paths into the request body, such as `name`,
 * `table[1].commanderCardId` or `players[0].name`. Screens care about the first
 * segment, because that is the input the path belongs to.
 */
export function rootFieldPath(path: string): string {
  return /^[^.[]+/.exec(path)?.[0] ?? path;
}
