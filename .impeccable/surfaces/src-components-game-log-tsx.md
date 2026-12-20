---
version: 1
slug: "src-components-game-log-tsx"
primary_target: "src/components/game-log.tsx"
related_targets: ["src/components/game-history-controls.tsx","src/lib/game-history-view.ts","src/components/player-preview.tsx"]
---

# MTGPod · game history

## Scope

The game history board: one closed line per game (the arrow that opens it, the date, the winner and commander, the other players' portraits standing shoulder to shoulder with no frame of their own, the turn, up to three trophies, the NEW tag), an opened detail, and the heading's own actions — Mark all seen and Export CSV. The heading has no count or season line of its own, and there is no Expand all or Collapse all. The detail shows everyone at the table with their commanders, the winner crowned and in gold, a ring glyph after the commander of a player who had a turn 1 Sol Ring, an old game's tags under the neutral label "Old tags", the notes, and a score card beside the table with how it was won, the one-sidedness score and the bracket. The Flavor filter is gone from the controls, which now hold Winner, Player, Min turns, Max turns, Winning commander, Commander and the one-sidedness range.

## Mode

Read, with one action for a recorder at the right of the heading. The list is scanned by date and winner, and a row opens in place.

## Audience

The pod and its visitors on a phone at the table, and the recorder later on a laptop.

## Job

Answer "what happened in these games?" game by game, let a visitor page through them, and keep every game in its column whether or not it is open.

## Proof

The demo pod at 390, 768 and 1440 pixels: 22 games in the history with month headings, the NEW tag on the unseen game, the Filters panel with Winner, Player, Min turns, Max turns, Winning commander, Commander, One-sidedness from and One-sidedness to and no Flavor field, and the search placeholder "A player, a commander, a story, a note". Opening the demo game s12c-01, won by Sam with a turn 1 Sol Ring, shows Sam crowned and in gold with the ring after Winota, Joiner of Forces, and the score card reading "Goblins, then dragons", a one-sidedness of 4 and a bracket of 2.4, and the page did not scroll sideways. A throwaway in-memory pod was checked at the same widths: its just-saved game opened by itself.

## Constraints

- A closed row is one line from md and two short lines on a phone; the arrow stays at least 44px on a phone.
- Columns keep their places; an opened row grows below its own line.
- The history's search, filters, season and sort live in the address.
- Five games show at a time behind "Show 5 more"; the list does not scroll sideways at 390, 768 or 1440 pixels.

## Direction

The High-Score Cabinet's game ledger: dated lines under month rules, with state printed as a tag rather than a glow.

## Open decisions

The owner asked for the highlight to be removed, so this board no longer dims the games a chosen player was not in, and the heading no longer carries a Clear highlight action or the screen reader sentence that described the dimming. The Player filter inside Filters, and the player preview's "Show only … games", still narrow the list to one player.

## Direction contract

**THESIS:** Each game is one closed line that opens where it stands: the date, the winner, the table, the trophies and the words of the game, told once.

**OWN-WORLD:** Rows under 2px Row Rules, the date in Jersey 15 at soft ink, the winner in uppercase Body, the others as portraits that lean over one another, the NEW tag in amber with cabinet-black text, trophy badges at 16px on a ruled plate. The detail's winner wears the crown in the palette's gold and the name in arcade gold; the score card sets its figures in Jersey over square cells filled in gold.

**STORY:** The visitor reads the newest games first, sees which game is new, opens a line for the table, the story of the win and the trophies, and plays an award from its badge. A recorder exports the pod's games, or edits and deletes one from its detail.

**FIRST VIEWPORT:** The ruled heading "Game history" with Mark all seen and Export CSV at its right, the search field, Season, Sort and Filters, then the first month heading and its games.

**FORM:** Extension of the established pod page; no roll.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
