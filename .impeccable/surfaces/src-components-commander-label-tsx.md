---
version: 1
slug: "src-components-commander-label-tsx"
primary_target: "src/components/commander-label.tsx"
related_targets: ["src/components/commander-hover-card.tsx", "src/components/game-log.tsx", "src/components/commander-search.tsx"]
---

# MTGPod · the commander's name and its card

## Scope

Every place a commander is named: the standings, the game history (the closed row's winner and the opened detail), the statistics page, the player page and preview, the create flow, pod settings, the record dialog's seat rows and the commander search's results. The name is the whole mark now; the pixel sprite and the Keyrune set symbol are switched off on these screens.

## Mode

Operate. A name that opens the card it stands for, and a way to Scryfall for the whole card.

## Audience

The pod's players: on a phone at the table, on a laptop later, and with a keyboard.

## Job

Answer "what does this commander do?" without leaving the page, and let the visitor who wants more reach Scryfall's page for the card.

## Proof

The demo pod (met by name only) and a seeded real pod (met by its whole card): Krenko, Mob Boss in the standings, in the game history, in the opened detail, on the statistics page, on a player page and in a search result.

## Constraints

- The card is Scryfall's small picture of the whole card, unaltered and at its own size: 146 by 204 pixels, never stretched, never cropped or overlaid. Where an image appears, the Scryfall credit appears inside the same card.
- The card is square, 2px Cream Ink on Cabinet Panel, no radius, no shadow.
- Card text is 15px for the name and 13px for the rest; the mana cost uses the Mana symbols.
- A card cached before Scryfall's page address was kept shows its name as plain text, not a link.
- In a control that does its own job with a press — a search result, and anywhere a name sits inside a bigger control — the name does not steal the press; the card and its own link stay reachable by keyboard.

## Direction

The commander's name becomes the door to its card, inside "The High-Score Cabinet".

## Open decisions

Where the card opens over a list, it covers the rows below it; in the commander search it covers two or three results. Chosen for consistency with the trophy tooltip. A card that would leave the window shifts sideways, and flips above its name when the space below is short.

## Direction contract

**THESIS:** The name is the card. Hovering or focusing a commander's name opens the card itself — the printed card, whole and unaltered — rather than a decorated summary; a mouse press on the name leaves for Scryfall.

**OWN-WORLD:** A square card on the cabinet panel, 2px cream rule, the card's printed art at its own size above the facts the app already stores: name, set, type line and mana symbols. No frame, border or gloss is drawn around the art.

**STORY:** The visitor meets a name in a table, a log or a list, rests on it or tabs to it, and sees the card whole. The card's own link takes them to Scryfall; Escape puts the focus back on the name.

**FIRST VIEWPORT:** The card opens 8px below the name, or above it when the space below is short, and never leaves the window's sides. At 390px it is 288px wide at its widest and stays inside the gutters.

**FORM:** Extension of an established surface: the same square tooltip the trophies and hints already use, now holding a picture. seed: none (pinned), from the request "commanders must be hoverable to show the card. When clicked, it should redirect them to scryfall".

**FINISH:** "unreviewed and undocumented is unfinished"; the card's picture is Scryfall's and carries its credit in the card.
