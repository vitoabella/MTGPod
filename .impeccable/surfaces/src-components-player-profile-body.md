---
version: 1
slug: "src-components-player-profile-body"
primary_target: "src/components/player-profile.tsx"
related_targets: ["src/components/level-tag.tsx","src/pages/player-page.tsx","src/pages/demo-player-page.tsx","src/components/section-pill.tsx","src/lib/section-pill.ts","shared/level.ts"]
---

# MTGPod · the player's page body

## Scope

The player's page under the pod's banner, for a real pod and for the demo: the name with its level tag and Claimed tag, the player's line, the usual commander, then the level's title, the experience, what the next level asks and the account's IGN, then the record, seasons, tablemates, commanders and trophy case. A name nobody has claimed carries no level, no title, no experience and no IGN, and nothing stands in their place.

## Mode

Read, with the "Edit this page" form for the name's own line and accent.

## Audience

The pod's players and anyone following a link to a player, on a phone at the table or a laptop later.

## Job

Answer "who is this, how far along are they, and how have they done?" without a further request: the level, title and experience arrive with the page's own data.

## Proof

The demo pod at 390, 768 and 1440 pixels: Alex and Priya carry their levels beside their names and their titles, experience, next levels and handles under them; Jordan's unclaimed page carries none. The facts line wraps under the name at 390px without pushing the page sideways.

## Constraints

- The level tag is the shared printed tag, 2px-bordered and at least 13px, never the player's accent.
- The title, experience, next level and IGN sit in one wrapped line of 15px facts under the usual commander, with Label captions in Faint Ink.
- "Next level" reads as "100 to level 25", so the figure needs no sentence.
- The IGN is shown in the casing its person typed; without one the fact is left out.
- Experience is the trophy points of every name the account has claimed, over every pod, so the figure can exceed this pod's own points.
- The page's four sections — seasons, most shared table, commanders and the trophy case — also stand in the floating outline at the top right, under the top bar, which keeps a 52px right lane on the page below 960px.

## Direction

The High-Score Cabinet: the player's card, with the level as a printed stamp and the progression as a row of labelled facts, no badge art.

## Open decisions

None. The owner decided the level is one per person across every pod and that an unclaimed name shows no level.

## Direction contract

**THESIS:** The player's page is their card: name and level at the top, a quiet line of the facts behind the level, then the record.

**OWN-WORLD:** Cream ink on Cabinet Black, a 2px rule under the identity, Label captions in Faint Ink, the shared LV tag.

**STORY:** The visitor reads the name, sees its level, and learns the title and the experience behind it before reading the record.

**FIRST VIEWPORT:** The player's name at display size with "LV 24" and Claimed beside it, then the line, the commander, and the row of title, experience, next level and IGN.

**FORM:** Extension of an established surface; no roll.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
