---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: ["src/index.css","src/pages/pod-page.tsx","src/components/game-log.tsx","src/components/pod-record.tsx","src/components/trophy-case.tsx","src/components/board.tsx","src/components/section-pill.tsx","src/lib/section-pill.ts"]
---

# MTGPod · pod season page

## Scope

The pod's page, for a real pod and for the demo pod: the pod band (title with the pod's three rarest trophies beside it and a count of the rest, privacy, the season switcher with All time as its last choice, game count, countdown), the owner strip, and four boards — the pod record, the leaderboard with the period's two side figures, the game history with its own season picker, and the trophy room. It is the surface every other pod screen hangs from: statistics, settings and player pages are reached from here and lead back through the breadcrumb. A floating outline of the four boards sits in the bottom-right corner of the window (`src/components/section-pill.tsx`), and the page keeps a right lane for it while the window has no margin of its own.

The router also holds the account's doors: sign in, sign up, the form that asks an older account for its IGN (`/welcome`), and My profile. My profile and the claim page sit behind `RequireIgn`, so an account made before IGNS existed is asked once, before anything else in the account.

## Mode

Operate. The visitor comes to read a season and, when a pod member, record a game. Scanability, consistent affordances and real data lead; the world shows up in type, palette, density and one signature move.

## Audience

The owner's Commander playgroup, at a kitchen or game-shop table on phones right after a game, and on laptops later that night. Other pods browse the same page for their own games.

## Job

Answer "who is winning this season, and what happened in these games?" in seconds, then let a member record the next game without leaving the page, and let anyone step back through the seasons or replay a trophy.

## Proof

The demo pod: 37 games across six seasons, from January 2025 to September–December 2026, with 22 in the current season, six players, and trophies computed from those games by the shared rules.

## Constraints

- Phone and laptop both, with all-pixel type kept legible at table density.
- Seasons of four months; manual entry after play; public view, member edit.
- Stack: React, Tailwind 4 tokens in `src/index.css`, strict TypeScript.
- The pod's accent and pattern are chosen by its owner; the page must stay readable under all six accents and four patterns.
- The section outline hides behind the record and add-player dialogs and the award screen, and never covers a pressable control: below 1240px the band and the boards take a 52px right lane for it (the player pages hold it below 960px and settings below 840px, where the window's own margin is enough).

## Direction

Arcade High Score: the pod season as the arcade high-score table, chosen by the user in chat after the direction round; the two held-back alternates (transit map, grid-built numerals) were declined by the user and are not to be dealt again. The page is set as boards on the cabinet face: each section is a panel one step lighter than the patterned ground, drawn with a 2px rule.

## Open decisions

- How strongly the boards should stand off the ground (a tonal step and a rule now); a strip of section tabs under the top bar and a two-column ledger were offered as other layouts and are not chosen.
- Pod settings is reached from the owner strip; whether it also earns a place in the top bar is undecided.
- The owner strip's three actions are icons: Pod settings, Invite link (the same owner link, renamed from "Copy owner link") and Add player, each a 44px square on phones with its name on the shared tooltip card. The initials chip in each standing and the highlight it toggled are gone; the player preview's "Show only … games" and the history's Player filter are the ways to narrow the games to one name.

## Direction contract

**THESIS:** The pod's season is the arcade high-score table: rank, initials, wins on a black cabinet screen, with Magic's five mana colors marking every deck. Each section of the page is its own board on the cabinet face, so the standings, the games and the trophies never run into one another. It refuses the neutral stats dashboard and the parchment card-frame homage.

**OWN-WORLD:** Patterned near-black cabinet ground; boards in a panel one step lighter, bordered by a 2px rule, with shelves and cells dropping back to the cabinet black inside them; cream ink, arcade gold for first place, one action red; no radius. Jersey 15 for scores and headings, Pixelify Sans for everything read; 16px mana pips in five colors; whole-cell win-rate bars on a visible 10-cell grid; state marks are printed tags, not glows; helper sentences live in a square tooltip card behind a small question mark.

**STORY:** In one glance the visitor sees who leads the season, recognizes each game by winner and commander, and reads how one-sided it was. They page through five games at a time, pick another season in the history's own picker without moving the standings, and press a trophy a game earned to watch its award again. A pod member records the next game and watches it land as a held NEW mark until it is seen. The pod's own rarest trophies stand beside its name; pressing one opens the same card as the shelf and replays its award, while the `+N` placeholder counts the rest and carries the visitor to the trophy room.

**FIRST VIEWPORT:** A full-width top bar: MTGPod wordmark in gold, section anchors (Leaderboard first), and the pod's one accent action (Record a game). Under it the breadcrumb and the pod band on the patterned ground: the pod's name in display type with its three rarest trophies as 32px badges and a `+N` placeholder beside it, its tagline, a privacy tag that explains itself on hover, the season switcher with the game count, and the season countdown. The first board follows: the pod record, six dark cells over a 2px rule with "More statistics" at the right of its heading. The next board holds the leaderboard, six ranked rows with rank numerals at 48px and first place in the accent, the Rank column carrying a question mark that explains the Wilson score, and the two season figures beside them across a rule. The outline's filled square waits in the bottom-right corner.

**FORM:** Arcade high score table, position 5 of 7 grounded directions; seed:c09238df16c6ef2b.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
