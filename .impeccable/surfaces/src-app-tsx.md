---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: ["src/index.css","src/pages/pod-page.tsx","src/pages/demo-page.tsx","src/lib/pixel/palette.ts","src/lib/pixel/portraits.ts","src/lib/pixel/glyphs.ts","src/lib/pixel/frame.ts","src/lib/banner/characters.ts","src/lib/banner/scenes.ts","src/lib/banner/banner-scene.ts","src/lib/awards/badges.ts","src/components/pixel-glyph.tsx","src/components/player-face.tsx","src/components/pixel-frame.tsx","src/components/commander-art.tsx","src/components/board.tsx","src/components/section-heading.tsx","src/components/pod-banner.tsx","src/components/pod-record.tsx","src/components/standings.tsx","src/components/pod-stats.tsx","src/components/most-paired.tsx","src/components/game-log.tsx","src/components/trophy-case.tsx","src/components/player-preview.tsx","src/components/section-pill.tsx","src/lib/section-pill.ts","shared/api.ts","server/scryfall.ts","server/schema.ts"]
---

# MTGPod · pod season page

## Scope

The pod's page, for a real pod and for the demo pod: the pod bar (the pod's name with its three rarest trophies beside it and a count of the rest, and the season switch with All time pinned at the top of its list), which sits under the breadcrumb and holds to the top of the window for the rest of the page; under it the tagline, the privacy tag and the season countdown, which keeps its size on an ended season and says "Season ended"; the owner strip; and four boards: the pod record for the season on show or over every season, the leaderboard with the period's two side figures (the top three commanders and the pair with the most games together), the game history with its own season picker and eight filters, and the trophy room. It is the surface every other pod screen hangs from: statistics, settings and player pages are reached from here and lead back through the breadcrumb. A floating outline of the four boards hangs at the top right of the window, a step below the top bar (`src/components/section-pill.tsx`), and waits for the cover to pass before it is drawn; the page keeps a right lane for it while the window has no margin of its own.

The pixel foundation it introduced lives in `src/lib/pixel/` (the palette, the pixel size, portraits, glyphs and frames) and is drawn by every other screen's pixel art from now on.

The router also holds the account's doors: sign in, sign up, the form that asks an older account for its IGN (`/welcome`), and My profile. My profile and the claim page sit behind `RequireIgn`, so an account made before IGNS existed is asked once, before anything else in the account.

## Mode

Operate. The visitor comes to read a season and, when a pod member, record a game. Scanability, consistent affordances and real data lead; the world shows up in type, palette, density and one signature move.

## Audience

The owner's Commander playgroup, at a kitchen or game-shop table on phones right after a game, and on laptops later that night. Other pods browse the same page for their own games.

## Job

Answer "who is winning this season, and what happened in these games?" in seconds, then let a member record the next game without leaving the page, and let anyone step back through the seasons or replay a trophy.

## Proof

The demo pod: 37 games across six seasons, from January 2025 to September to December 2026, with 22 in the current season, six players (five with characters, one still a shadow), and trophies computed from those games by the shared rules. Its commanders carry Scryfall's card and art addresses, so the top commanders show real art.

## Constraints

- Phone and laptop both, with all-pixel type kept legible at table density.
- Seasons of four months; manual entry after play; public view, member edit.
- Stack: React, Tailwind 4 tokens in `src/index.css`, strict TypeScript.
- The pod's accent and pattern are chosen by its owner; the page must stay readable under all six accents and four patterns.
- Pixel art follows the owner's rules of 17 December 2026: no mixels, one pixel size and one palette (`src/lib/pixel/palette.ts`). A test fails if a sprite draws a color outside the palette.
- Card images come from Scryfall unaltered: the top commanders show Scryfall's own art crop inside a pixel frame, never a crop of our own, and the credit stays on the screen.
- The section outline hides behind the record and add-player dialogs and the award screen, and never covers a pressable control: below 1240px the band and the boards take a 52px right lane for it.

## Direction

Arcade High Score, the cabinet that deals Magic cards, chosen by the user in chat and turned up on 17 December 2026: the owner asked for less text and more pictures, Magic's borders and frames, more pixel art, one pixel size and one palette, players standing as their characters beside their names, and the top three commanders as framed card art. On 20 December 2026 the owner polished the screen: the season switch moved up beside the pod's name into a bar that stays while the page scrolls, with All time first; the pod record follows the season and shows the pod's place among pods as a percentile; an ended season keeps the clock's size; no question-mark icons remain, the words themselves open the explanations; and a game's detail gives its winner a crown and a gold name, marks a turn 1 Sol Ring as a ring beside the commander, and sets how it was won, its one-sidedness and its bracket in a score card beside the table.

## Open decisions

- Whether the player page, the statistics page and My profile take the card frame and the name bars too. Today only the pod screen (and the demo, which is the same screen) is framed; the other screens keep the plain board and the ruled heading.
- Whether the three owner-strip keys keep the Icons8 pictures. They already sit on the 2px pixel and the palette's cream, but they are drawn in a thinner line than the app's own sprites.
- A win count stands beside each top commander's art, never on it. If the owner wants the art to stand alone, the figure moves into the hover card.
- How strongly the boards should stand off the ground: each board is now a framed card in the pod's accent. A pod with the red accent shows red name bars, which the One Action Red Rule otherwise reserves for what can be pressed; the accent was already allowed on headings and the first-place rank.
- Pod settings is reached from the owner strip; whether it also earns a place in the top bar is undecided.
- On 20 December 2026 the pod's page tells its two keys apart. Whoever opens the pod's invite link gets the recording strip ("You can record games here."), a Claim button beside each open roster name on the leaderboard and no settings; the creator, holding the owner key or an owner account, owns the pod and may also claim the name they marked as their own while making the pod. The strip's Invite link action copies the invite link and says to send it to the pod; the copied-link notice no longer warns that the link works like a password, because the owner link, which does, has its own place in the settings.

## Direction contract

**THESIS:** The pod page is the arcade cabinet that deals Magic cards. Every board is a card: a frame in the pod's accent with a name bar, and inside it the pod's own pixel art stands where text used to. It refuses the wall of text (a commander spelled out, a player reduced to initials) and the parchment homage: these frames are drawn in cells, not printed on paper.

**OWN-WORLD:** The Cabinet 64 palette, and nothing outside it, for every sprite. One pixel of 2 CSS px for badges, portraits, glyphs and frames; the banner and the most-paired stage at a whole multiple of it, never a fraction. The card frame in pixels: an ink outline, a light and a dark bevel step, the frame color, and an ink groove; on boards the frame takes the pod's accent and the name bar its ink, on a commander's art the frame takes the commander's color identity (gold for more than one color, metal for none). Portraits and characters wear the player's accent cloth, or the pod's; a name nobody has claimed stands as a shadow with a question mark. Jersey 15 and Pixelify Sans are unchanged.

**STORY:** In one glance the visitor sees who leads (a face beside every name on the leaderboard), which commanders win (three framed arts on a podium, the first the largest, each with its wins and the faces of those who won with it), who plays with whom most (the two characters standing side by side in a corner of the pod's own scene) and what happened in the last games (the winner's face, the table's faces and the trophies a game earned). The season switch beside the pod's name changes the record, the standings and the side figures at once and stays in reach all the way down. Opening a game shows the table, the winner crowned and in gold, and the game's figures on a score card. Hovering a name opens the same preview, hovering or focusing a commander's art opens its card, and pressing it opens Scryfall.

**FIRST VIEWPORT:** A full-width top bar: MTGPod wordmark in gold, section anchors, and the pod's one accent action (Record a game). Under it the banner at whole pixels, everyone on the roster standing in the pod's scene, then the breadcrumb. The pod bar follows on the patterned ground: the pod's name in display type with its three rarest trophies as 32px badges and a `+N` key, and the season switch at the right, with All time at the top of its list. Under the bar, the tagline, the privacy key and the season countdown. The first board follows, framed as a card: a gold name bar reading Pod record, then six cells for the season on show, each opened by a pixel glyph or a player's face, and the two plaques under them. The next card holds the Leaderboard bar, the ranked table with a portrait in every row, the podium of top commanders beside it and the pair with the most games together under both. The outline's filled square waits at the top right, under the top bar, once the cover has passed it, and steps below the pod bar once that holds.

**FORM:** Arcade high score table, position 5 of 7 grounded directions, extended by the owner's decisions of 17 December 2026; seed: none (pinned) "less text and more pictures, Magic's borders and frames, more pixel art, no mixels, a fixed pixel size and a restricted palette, the players' characters beside their names, and the top three commanders as framed card art".

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
