---
version: 2
slug: "src-pages-profile-page-tsx"
primary_target: "src/pages/profile-page.tsx"
related_targets: ["src/components/player-card.tsx","src/components/player-card-editor.tsx","src/components/player-preview.tsx","src/components/my-decks.tsx","src/components/profile-hero.tsx","src/components/my-stats-view.tsx","src/pages/my-stats-page.tsx","src/pages/dev-profile-gallery.tsx","src/lib/pixel/profile-art.ts","src/lib/pixel/avatar.ts","src/lib/pixel/card-art.ts","src/lib/pixel/set-symbols.ts","src/lib/player-card-view.ts","src/lib/account-stats-view.ts","shared/api.ts","shared/stats.ts","shared/level.ts","server/routes/me.ts","server/schema.ts"]
---

# MTGPod · My profile

## Scope

A signed-in account's own page, reached from the account corner (its home is the Pods board). From the top: the account's player card with its quick figures and its record (the hero), then **My Decks**, the decks the account keeps for itself, then **Your pods** with the banner of the name claimed in each, then **Your record** over every pod together. "View stats" opens the account's extended statistics page at `/me/stats`. The player card is a pixel-art Magic card front that stands for the person everywhere: it opens when a name is hovered or pressed in a pod, and its character stands in every banner and portrait.

## Mode

Operate, on a page that is otherwise Read: the identity block answers a question, the player card is a tool with one save, and My Decks is a chooser the account fills in.

## Audience

The signed-in player, on a phone after a game or a laptop later.

## Job

Answer "how am I doing, over everything and this season, and with which commanders?" in one look, then let the account keep the decks it brings to any pod's table and build the card the rest of the pod will see beside its name.

## Proof

Checked in the running app: the card tool at a 1000-pixel viewport and in a 390-pixel frame, and at 320 pixels. My Decks and the top of the page at `.impeccable/review/profile-decks-roster-*.png` and `.impeccable/review/profile-hero-scores-*.png` (1000 and 390 pixels), the stats page at `.impeccable/review/profile-stats-desktop.png`, all drawn from the developer's gallery at `/dev/profile` with sample data and the same components the page uses.

## Constraints

- The account's name is labelled "Display name"; the handle is labelled "IGN" and shown in the casing its person typed.
- Experience is the trophy points of every roster name the account has claimed, over every pod; the level is one per person, counted at 100 points a level.
- The email stays a quiet line under the name, in Soft Ink.
- The card's title, cost, type, stats and trophies are never chosen: they follow from the account.
- **Decks belong to the account, not to a pod.** My Decks sits above Your pods. A deck is a commander, an optional nickname and an optional link (a deck list, a video, a primer). The same decks are offered in every pod where the account has a name, when a game is recorded. A name nobody has claimed keeps its decks on the pod's settings, as before.
- A deck is drawn by its commander's art: Scryfall's own crop, shown whole in a frame of the commander's colors, with the deck's name under the art (its nickname, or the commander's name when it has none). Nothing is drawn over the art.
- Only colors of the Cabinet 64, whole cells at a whole pixel, no radius, no gradients, no shadows.
- No sideways scrolling at 320, 390, 768 or 1440 pixels.

## Direction

An extension of My profile inside "The High-Score Cabinet". The hero, the decks and the stats page are boards and frames the cabinet already draws: a card in the board's frame, commander art in a color-identity frame, whole cells for rates and seasons, and printed marks for state.

## Open decisions

Decided with the owner: the card's title, the removal of the ready-made characters and the single save; decks belong to the profile. **Decided with the owner on 21 December 2026:** of the three deck looks and the three hero designs compared in the gallery at `/dev/profile`, the Roster and the Scores design ship; Stage, Shelf, Cabinet and Timeline were removed. Still parked: the expansion symbol is rolled per card, and the season on an unclaimed name's symbol is always 1 until seasons are numbered.

## Direction contract

**THESIS:** My profile is the arcade's own "continue screen": the player's card stands as the character, the record reads as the high-score table, and the decks line up as the characters to pick. It refuses the stats dashboard of rounded tiles and the settings form of text rows: every figure is a cell, a shelf or a framed picture, and the deck list is a character selection, not a table.

**OWN-WORLD:** Cabinet Black and Row Rule panels; the player card in its color-identity frame on a pixel shelf; commander art in the frame of its colors with a lit and a shaded step, the deck's name on a name bar under it; a gold cursor block that marks the chosen deck; whole cells for win rates and for a season's wins; Jersey 15 numerals for wins, games and turns; the deck, cup, target, hourglass and swords glyphs beside what they count; one accent action per board.

**STORY:** The player opens My profile and reads at once how they have done over everything and this season, with which commanders, and how many trophies they hold. They press View stats for the long record. They add a deck by choosing its commander, naming it and pasting a link, and it stands with the others; from then on every pod's record form offers it.

**FIRST VIEWPORT:** The breadcrumb and "My profile". The hero: at the left the player card at the largest whole pixel its column holds with Edit under it; at the right the record over every pod (games, wins, win rate, trophies), the seasons as one line each with their rate cells, the commanders with the most wins as framed art with their rate, and View stats. Under it the "My Decks" board: the decks as their commanders' art in a row, the chosen one large with its name under it, and an empty slot that opens the add form (commander search, nickname, link). Then Your pods and Your record as before.

**FORM:** Extension of My profile; a code-led decision round of three looks for the decks and three designs for the hero, settled on the Roster and the Scores design. Seed: none (pinned) "The design of this section should be like a character selection screen that uses the deck commander's art from scryfall, with the deck name below the art."

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
