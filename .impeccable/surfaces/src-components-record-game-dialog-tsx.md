---
version: 1
slug: "src-components-record-game-dialog-tsx"
primary_target: "src/components/record-game-dialog.tsx"
related_targets: ["src/components/pixel-slider.tsx","src/components/number-stepper.tsx","src/lib/game-form.ts","shared/bracket.ts"]
---

# MTGPod · record a game dialog

## Scope

The modal form on a pod's page for recording a game or editing a recorded one: the date, the turn it ended on, who was at the table with which commander, who won, whether each seated player had a turn 1 Sol Ring, how it was won, how one-sided it was, the bracket and notes. It is the only way a game enters the app; the old Flavor section is gone.

## Mode

Operate. The pod's owner or a member fills this in on a phone at the table or on a laptop the same night. The task is short and repeated, so every field reads in one glance, explains nothing twice and can be set with one hand.

## Audience

The pod's owner and anyone the owner lets record games: one enthusiastic player of a Commander playgroup, usually right after a game, often on a phone.

## Job

Record who played, who won and how the game went in under a minute, then see it land in the season's log.

## Proof

The dialog was checked at 390, 768 and 1440 pixels in headless Chrome against an in-memory API: a new game showed no Flavor legend and no Flavor field, the "How it was won" placeholder read "Turn 1 Sol Ring into Arcane Signet into Krenko :'0", each seated row carried its own Turn 1 Sol Ring tag, and the mark on Ben toggled with the Space key and filled gold. Saving that game closed the dialog and the opened history row named "Turn 1 Sol Ring: Ben"; nothing scrolled sideways at any of the three widths. Earlier checks covered 375px and 976px with six players, sixteen players, long names, a pod without players, a game saved before turns were kept and a game saved with a bracket of 2.7.

The offered bracket was checked at 390px and at 1280px on a pod with an older game at 2.4, a newer one at 3.6 and a newest one without a bracket: a new game opened at 3.6, Clear emptied it and it stayed empty, the next opening offered 3.6 again, the right arrow moved it a tenth, a game saved at another bracket was offered at the next opening, and editing the oldest game showed its own 2.4.

## Constraints

- Native modal dialog, 36rem wide at most and the viewport height minus 32px, with a sticky action row.
- Seasons are four calendar months; the form says which season the chosen date falls in.
- A table holds 2 to 8 players; the pod's roster may hold 16.
- The bracket is a number from 1.0 to 5.0 in tenths and optional; the one-sidedness is 1 to 5 and optional. Both may be left empty.
- How it was won is limited by `LIMITS.howWon` characters; a longer story belongs in Notes.

## Direction

The High-Score Cabinet: flat, square, ruled in 2px lines, with gold for what is chosen and cream for what can be pressed. The form keeps the incumbent look and changes only its controls and its flow.

## Decisions

- At the table is one list with one row per player, so a name appears once: a checkbox seats the player, the row then shows the commander, and a Won tag on the row marks the winner.
- A seated row carries its own Turn 1 Sol Ring tag on the second line, at the left of the commander and the Change action, in the same square printed style as Won: an outlined tag that fills Arcade Gold when chosen. Its accessible name says who it is about, as in "Ben had a turn 1 Sol Ring". The one-sidedness score stays the only measure of how one-sided the game was.
- The turn is stepped with a left and a right arrow and can still be typed.
- The bracket is a slider in tenths with a line that names and describes the position; the one-sidedness is a row of five cells that fills from the left and snaps to whole numbers.
- The season appears as its number in the pod's own history, not as its dates.
- The form carries no instructions beyond its labels and its error messages.
- A new game opens at the bracket the pod played at last, the one on the newest game that has a bracket over every season, so a pod that plays at the same bracket does not set it each time. Moving or clearing the slider ends the offer for that opening, and a game being edited shows its own bracket.
