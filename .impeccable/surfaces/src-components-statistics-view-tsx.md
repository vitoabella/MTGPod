---
version: 1
slug: "src-components-statistics-view-tsx"
primary_target: "src/components/statistics-view.tsx"
related_targets: ["src/pages/pod-stats-page.tsx","src/pages/demo-stats-page.tsx","shared/stats.ts","shared/api.ts","server/routes/pods.ts"]
---

# MTGPod · statistics page

## Scope

The public statistics page over one season or over every season together. A strip of season blocks is the page's switch; beneath it stand the boards Commanders, Players (with Head to head and Played most with), How long games run, Busiest nights, Brackets, Favorite weekday, Turn 1 Sol Ring and Runs of wins. A season's figure is drawn filled, with the same figure over every season outlined beside it.

## Mode

Read. The visitor reads the season strip, chooses a season, and scans each board; sorting a board and hovering a picture or a column is how they look closer.

## Audience

The pod's players and any visitor with the link. On a private pod the figures that name or count days of play stay with the owner and members.

## Job

Answer "what does this pod's history look like, and how does this season sit against it?" with the names and counts behind the standings, on a page that never runs long.

## Proof

The demo pod's page at `/demo/stats` was checked at 390 and 1440 pixels: the season strip opens on the running season, choosing a season or All time redraws every board, the Commanders and Players boards rank by the Wilson score and re-sort from their name bars (`?commanders=wins`), a season's rates and columns carry the outline of every season while All time shows none, the nights are one strip with the three busiest named under it, the page does not scroll sideways, and the tests of the sorts, the season choice, the shared rules and the route pass.

## Constraints

- Public, like the rest of the pod page; only dates of play are withheld on a private pod.
- Commanders are ranked by the Wilson score of their win rate, as the players are, and both ranked boards can be sorted.
- A board with no figure says so in one plain line rather than printing a zero.
- The season and each sort live in the page's address, so a shared link opens the same view.

## Direction

The High-Score Cabinet's statistics board: each family a board drawn as a card with its name bar, its figures in whole cells, a commander as its art in a frame of its colors and a player as their portrait.

## Direction contract

- **THESIS:** The pod's seasons lie side by side as blocks as wide as their games, and the block chosen is the season every board beneath is drawn for; each figure stands filled for that season inside the outline of the same figure over every season. It refuses the statistics page that stacks one long list under each heading.
- **OWN-WORLD:** Cabinet black ground; boards framed in the pod's accent with a Jersey 15 name bar; figures as cream whole cells on Empty Cell tracks, with all time as a Soft Ink outline; a commander as Scryfall's art crop in a pixel frame of its colors, a player as their 32px portrait; gold for rank one and for the chosen season; no radius, shadow or gradient.
- **STORY:** The visitor reads the strip as the pod's history at a glance, presses a season, and sees every board redraw inside the outline of all time. They sort commanders and players by what they care about, open a commander's card or a player's preview from its picture, and read how long games run and when the pod plays from columns they can hover.
- **FIRST VIEWPORT:** The breadcrumb, the display heading Statistics and its one line; the Seasons board across the full width, its blocks in date order with All time at the left, each as wide as its games above the narrowest width its name fits in, the season on show in the gold frame, and what a filled figure and an outline stand for in its name bar; beneath it, from 1280px, two boards side by side: Players, its ranked rows whole at the fold, and Commanders, its first rows with their art and the faces of their pilots; every other board follows below the fold.
- **FORM:** The Season Strip, fourth of the seven grounded structures; seed:a3628e204b8e121f
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

## Decisions

- The page opens on the season the pod page opens on: the running season when the pod has played in it, and otherwise the season of its latest game. All time shows no outline, because it is the outline.
- Commanders sort by Wilson score, wins, games, win rate or name; players by the same keys. Each choice is its own address parameter, `commanders` and `players`.
- Commanders shows six rows of the ranking and offers Show all; another sort shows every row, so no rank is hidden. The busiest nights are drawn as one strip, a column for every night of the season, with the three busiest named under it.
- Each row keeps the rank the Wilson score gives it, whatever sort is on show; a sort only reorders the rows. A player with no games has no row.
- From 1280px the boards stand two abreast; below that they stack, so a row never has to share its width.
- Turn 1 Sol Ring is one row per player who has one, most games first, with the count beside the name. A game recorded before the mark was asked names no player, so it does not appear here.
