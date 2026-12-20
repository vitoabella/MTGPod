---
version: 1
slug: "src-components-standings-tsx"
primary_target: "src/components/standings.tsx"
related_targets: ["src/components/player-preview.tsx","src/lib/standings-view.ts","src/lib/pod-actions.ts"]
---

# MTGPod · leaderboard

## Scope

The standings board of a pod's page and of the demo pod: one ranked row per roster name, the period's rank, name with its level tag, its commander and game count, wins and the whole-cell win-rate bar. The initials chip that used to sit beside the name, and the dimming it toggled, are gone.

## Mode

Read. The ranking is the page's first answer, so the row stays a scan: numeral, name, wins, rate.

## Audience

The pod's players and anyone following a link to the pod, on a phone held at the table or on a laptop later.

## Job

Answer "who is ahead this season?" in one look, and mark the one player whose win the visitor has not seen yet.

## Proof

The demo pod at 390, 768 and 1440 pixels: six rows in rank order, first place in the pod's accent, Priya's unseen win still marked with the amber square beside her name, the levels of the claimed names printed beside them and none beside Jordan's unclaimed name, no dimmed row, and the table inside the window at every width. The real pod's three-row board was checked at the same widths.

## Constraints

- Four fixed column tracks — rank, player, wins, rate — separated by 2px Row Rules; they do not move when a game's state changes.
- No text below 13px; the rank numeral is 36px on phones and 48px from md.
- The row's amber flash on a recorded game stays, as does the 1px amber square beside a name with an unseen win.
- The name's level tag is a 2px-bordered printed tag at 13px, and an unclaimed name has none.
- The name is the only control in the row: it opens the player preview, whose "Show only this player's games" is the way to filter the history.
- No sideways scrolling at 390, 768 or 1440 pixels.

## Direction

The High-Score Cabinet: the ranked table, with the accent on first place and one printed mark for unsettled news.

## Open decisions

The owner asked for the player highlight to go. The initials chip had no other purpose, so it went with it, and with the `selectedPlayerId` state, the `onSelectPlayer` prop and the 40% dimming of the other rows. The game history's own Player filter and the player preview's "Show only … games" remain the ways to narrow the list, so nothing that the chip reached is lost.

On 20 December 2026 the row gained two printed tags and an optional control after the level tag: Creator on the one name the pod's creator claimed, You on the visitor's own name, and a Claim button on an open name while the visitor may claim it. The table draws them through one `besideName` render prop and the `creator` flag of a roster name; the demo passes nothing and draws none of them.

## Direction contract

**THESIS:** The leaderboard is a printed table: rank, name with its level, wins, rate, read top to bottom, with the amber square the only mark that asks to be looked at.

**OWN-WORLD:** Cabinet panel inside a 2px Row Rule, rows divided by Row Rules, rank numerals in Jersey 15 with the pod accent on first place, cream ink and soft-ink sublines, whole-cell rate bars snapped to the 2px grid.

**STORY:** The visitor reads the order, recognizes each name by its commander, and sees which game's result has not been seen yet. Pressing a name opens the preview rather than dimming the board.

**FIRST VIEWPORT:** The ruled heading "Leaderboard", then the four column headers with the Rank question mark, then the rows in rank order.

**FORM:** Extension of the established pod page; no roll.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
