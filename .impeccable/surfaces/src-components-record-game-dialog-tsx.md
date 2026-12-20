---
version: 1
slug: "src-components-record-game-dialog-tsx"
primary_target: "src/components/record-game-dialog.tsx"
related_targets: ["src/components/pixel-slider.tsx","src/components/number-stepper.tsx","src/components/player-decks-editor.tsx","src/components/commander-settings-row.tsx","src/lib/game-form.ts","shared/bracket.ts","shared/game-history.ts"]
---

# MTGPod · record a game dialog

## Scope

The modal form on a pod's page for recording a game or editing a recorded one: the date, the turn it ended on, who was at the table with which commander, who won, whether each seated player had a turn 1 Sol Ring, how it was won, how one-sided it was, the bracket and notes. It is the only way a game enters the app. The decks it offers are kept on the pod settings (Commanders) and on My profile, through `player-decks-editor.tsx`.

## Mode

Operate. The pod's owner or a member fills this in on a phone at the table or on a laptop the same night. The task is short and repeated, so every field reads in one glance, explains nothing twice and can be set with one hand.

## Audience

The pod's owner and anyone the owner lets record games: one enthusiastic player of a Commander playgroup, usually right after a game, often on a phone.

## Job

Record who played, who won and how the game went in under a minute, then see it land in the season's log.

## Proof

Checked in the browser against the local API at a 915px viewport and with the dialog held to its 358px phone width: a seated row read in three lines (name, pips and Won; commander with its cost and the deck's nickname; the Turn 1 Sol Ring tag and Choose commander), the winner's row took the gold frame and tint, and a picked deck ("Krenko goad") stood in bold before its commander. Choose commander opened a menu of the player's three decks, the seat's own marked with the gold cursor, ended by Another commander…; a player with no decks opened straight onto the Scryfall search. Saving without a turn, a score or a bracket named each field beneath its control ("Pick how one-sided the game was.", "Pick the bracket the table played at."). Nothing scrolled sideways.

Earlier checks covered 390, 768 and 1440 pixels with six and sixteen players, long names, a pod without players, a game saved before turns were kept and a game saved with a bracket of 2.7; the offered bracket was checked at 390px and 1280px.

## Constraints

- Native modal dialog, 36rem wide at most and the viewport height minus 32px, with a sticky action row.
- Seasons are four calendar months; the form says which season the chosen date falls in.
- A table holds 2 to 8 players; the pod's roster may hold 16.
- The bracket is a number from 1.0 to 5.0 in tenths; the one-sidedness is 1 to 5. Both are asked of every game. Only a game saved before they were kept opens without them, and it cannot be saved again until they are filled in.
- How it was won is limited by `LIMITS.howWon` characters; a longer story belongs in Notes.
- A name keeps at most `LIMITS.decksPerPlayer` decks; two may share a commander only under different nicknames. A game stores the commander a seat played with, never the deck.

## Direction

The High-Score Cabinet: flat, square, ruled in 2px lines, with gold for what is chosen and cream for what can be pressed. The form keeps the incumbent look and changes only its controls and its flow.

## Decisions

- At the table is one list with one row per player, so a name appears once. A seated row reads in three lines: the checkbox, the name and the Won tag; the commander with its mana cost; and the Turn 1 Sol Ring tag with Choose commander. Nothing is placed over anything else, so no line has to reserve room for a tag.
- Choose commander is the one way to change a seat's commander. Its caret turns over while the panel is open. The panel opens under the row and pushes the rows below it down rather than covering them, so it stays usable on a phone.
- A player who keeps decks gets a menu of them, oldest first, with their usual commander first as "Usual" when no deck is built around it, and Another commander… at the end. A player with no decks opens straight onto the Scryfall search, and Use usual stands beside Choose commander only then, once the commander differs from the usual one.
- A deck's nickname stands in bold before the commander it shares ("Roku goad · Roku, the Bonfire"), so two decks of one commander are told apart on the row itself.
- A Won tag and a Turn 1 Sol Ring tag are printed tags: outlined until chosen, filled Arcade Gold when chosen. Their accessible names say who they are about.
- One-sidedness and the bracket show nothing under their sliders until a value is chosen; there is no Clear, as every game has both. A game saved before they were kept says so in a hint until they are filled in.
- The turn is stepped with a left and a right arrow and can still be typed.
- The bracket is a slider in tenths with a line that names and describes the position; the one-sidedness is a row of five cells that fills from the left and snaps to whole numbers.
- The season appears as its number in the pod's own history, not as its dates.
- The form carries no instructions beyond its labels and its error messages.
- A new game opens at the bracket the pod played at last, the one on the newest game that has a bracket over every season, so a pod that plays at the same bracket does not set it each time. Moving the slider ends the offer for that opening, and a game being edited shows its own bracket.
