---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: ["src/index.css"]
---

# MTGPod · pod season page

## Scope

The pod's season page: season switcher, standings (win rates, games played), top commander, most-paired pair, game log with flavor details, and the record-a-game entry point. First proven surface for the whole app; later surfaces (game entry, stats, pod page) inherit this world.

## Mode

Operate. The visitor comes to read a season and, when a pod member, record a game. Scanability, consistent affordances and real data lead; the world shows up in type, palette, density and one signature move.

## Audience

The owner's Commander playgroup, at a kitchen or game-shop table on phones right after a game, and on laptops later that night. Other pods browse the same page for their own games.

## Job

Answer "who is winning this season, and what happened in these games?" in seconds, then let a member record the next game without leaving the page.

## Proof

Sample data, labelled synthetic, derived from one games list so standings, top commander and pairing always agree: 17 games in Season 12 (Sep–Dec 2026) and 9 in Season 11 (May–Aug 2026), six players with one commander each.

## Constraints

- Phone and laptop both, with all-pixel type kept legible at table density.
- Seasons of four months; manual entry after play; public view, member edit.
- Stack: React, Tailwind 4 tokens in `src/index.css`, shadcn primitives, strict TypeScript.
- No backend tables yet: the record-a-game dialog writes client state and says the data is sample.

## Direction

Arcade High Score: the pod season as the arcade high-score table. Chosen by the user in chat after the direction round; the two held-back alternates (transit map, grid-built numerals) were declined by the user and are not to be dealt again.

## Open decisions

- Flavor-characteristic list and the one-sidedness scale are still open in PRODUCT.md; the build shows only "Turn 1 Sol Ring" and "One-sided win".
- Membership and sign-in are not built; the record action is available in the sample.

## Direction contract

**THESIS:** The pod's season is the arcade high-score table: rank, initials, wins on a black cabinet screen, with Magic's five mana colors marking every deck. It refuses the neutral stats dashboard and the parchment card-frame homage.

**OWN-WORLD:** Near-black cabinet ground, cream ink, arcade gold for first place, one action red; 2px square pixel borders, no radius; Jersey 15 for scores and headings, Pixelify Sans for everything read; 16px mana pips in five colors; whole-cell win-rate bars on a visible 10-cell grid; state marks are printed tags, not glows.

**STORY:** In one glance the visitor sees who leads the season, recognizes each game by winner and commander, and reads how one-sided it was; a pod member records the next game and watches it land as a held NEW mark until it is seen.

**FIRST VIEWPORT:** A full-width top bar: MTGPod wordmark in gold, nav, and the only action-red button (Record a game). Under it the pod name, a season switcher and the game count. The standings lead: six ranked rows, rank numerals at 40px with first place in gold, color pips inside every commander cell, 10-cell rate bars. The game log follows with a NEW row in amber.

**FORM:** Arcade high-score table, position 5 of 7 grounded directions; seed:c09238df16c6ef2b.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
