---
name: MTGPod
description: A Commander pod's season, set as the arcade high-score table.
colors:
  cabinet-black: "#0a0a0f"
  cabinet-panel: "#12121a"
  cream-ink: "#f4efdc"
  soft-ink: "#cfc8ad"
  faint-ink: "#a6a08a"
  row-rule: "#2a2a33"
  cell-empty: "#262631"
  arcade-gold: "#f2c14e"
  amber-mark: "#f2a93b"
  action-red: "#ef4b3a"
  action-ink: "#160c09"
  error-ink: "#ff6b5a"
  mana-white: "#f1ead0"
  mana-blue: "#3b9ae1"
  mana-black: "#1d1b22"
  mana-red: "#ef4b3a"
  mana-green: "#3fa65b"
typography:
  display:
    fontFamily: "Jersey 15, ui-monospace, monospace"
    fontSize: "3rem"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "0.02em"
  headline:
    fontFamily: "Jersey 15, ui-monospace, monospace"
    fontSize: "2rem"
    fontWeight: 400
    lineHeight: 1
  body:
    fontFamily: "Pixelify Sans, ui-monospace, monospace"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.4
  secondary:
    fontFamily: "Pixelify Sans, ui-monospace, monospace"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.4
  label:
    fontFamily: "Pixelify Sans, ui-monospace, monospace"
    fontSize: "0.8125rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "0.08em"
rounded:
  none: "0px"
spacing:
  cell: "2px"
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "40px"
components:
  button-primary:
    backgroundColor: "{colors.action-red}"
    textColor: "{colors.action-ink}"
    rounded: "{rounded.none}"
    padding: "0 16px"
    height: "44px"
  button-outline:
    backgroundColor: "{colors.cabinet-black}"
    textColor: "{colors.cream-ink}"
    rounded: "{rounded.none}"
    padding: "0 8px"
    height: "40px"
  stat-panel:
    backgroundColor: "{colors.cabinet-black}"
    textColor: "{colors.cream-ink}"
    rounded: "{rounded.none}"
    padding: "16px"
  board:
    backgroundColor: "{colors.cabinet-panel}"
    textColor: "{colors.cream-ink}"
    rounded: "{rounded.none}"
    padding: "24px"
  new-mark:
    backgroundColor: "{colors.amber-mark}"
    textColor: "{colors.cabinet-black}"
  season-countdown:
    backgroundColor: "{colors.cabinet-black}"
    textColor: "{colors.cream-ink}"
    rounded: "{rounded.none}"
    padding: "8px 12px"
  owner-strip:
    backgroundColor: "{colors.cabinet-black}"
    textColor: "{colors.cream-ink}"
    rounded: "{rounded.none}"
    padding: "12px 16px"
  empty-state:
    backgroundColor: "{colors.cabinet-black}"
    textColor: "{colors.soft-ink}"
    rounded: "{rounded.none}"
    padding: "20px"
  commander-result:
    backgroundColor: "{colors.cabinet-black}"
    textColor: "{colors.cream-ink}"
    rounded: "{rounded.none}"
    padding: "8px"
  settings-player-row:
    backgroundColor: "{colors.cabinet-black}"
    textColor: "{colors.cream-ink}"
    rounded: "{rounded.none}"
    padding: "16px 0"
---

# Design System: MTGPod

## Overview
**Creative North Star: "The High-Score Cabinet"**

MTGPod is the screen at the end of an arcade game: a black cabinet face where the season's names and scores stay lit after the cards are packed away. It is a working screen, not a pavilion. The visitor reads the standings first, and the world enters only through type, palette, density and one signature move: the ranked score table whose changed rows hold a mark until they are seen.

The ground is a screen's black, the ink is warm cream, and first place burns arcade gold. Everything is flat, square and drawn in 2px rules, because a cabinet draws with pixels rather than shadows. Magic arrives as five mana-color pips on every deck; never as card frames, parchment, or bevels.

Deliberately refused: the neutral stats dashboard (white cards, blue accent, rounded stat tiles) and the parchment card-frame homage. Neither is a fallback when the screen feels plain.

**Key Characteristics:**
- Near-black cabinet ground with warm cream ink and no radius anywhere.
- Each section of the pod page is a board: a panel one step lighter than the ground, drawn with a 2px rule, with the pattern showing only around it.
- Arcade gold for the wordmark and rank one; amber for unsettled change; one saturated red for the single action.
- Jersey 15 for scores and headings, Pixelify Sans for everything read, both self-hosted.
- Mana identity as 16px color pips; win rates as ten whole cells.
- State is printed, not glowing: tags, held marks.

## Colors
A screen palette of near-black and cream, with a fixed action red, six pod accents and five data colors.

### Primary
- **Action Red** (#ef4b3a): the fixed action color. It marks the primary action on screens that do not carry a pod accent — Create a pod, Go to my pod, the save buttons of the create flow, and the confirming button of a destructive dialog. On a pod's own page the main action takes that pod's accent instead, with the accent's ink. Everywhere else Action Red is decoration and must go. Text on it is Action Ink (#160c09), which clears 4.5:1 where cream would not.

### Pod accents
- **Gold** (#f2c14e), **White** (#f4efdc), **Blue** (#6ab7ff), **Black** (#c2b2ea), **Red** (#ff7566), **Green** (#72d18e): the six accents a pod or player may choose. Gold is the default and the look the design starts with. The accent paints the first-place rank, the section headings and the pod's main action; each carries its own dark ink on a filled button. Black is lifted to a lavender so it stays readable on Cabinet Black rather than disappearing into it.
- The four background patterns — grid, scanlines, stars and none — are drawn at 8–10% accent strength behind the page. They are never strong enough to compete with body text, rules or panels.

### Secondary
- **Arcade Gold** (#f2c14e): first place in the standings and the wordmark. A player at rank 1, and the product's own name — no other text. The gold also frames a chosen option and fills a checked box, as a surface rather than a voice.

### Tertiary
- **Amber Mark** (#f2a93b): unsettled state. The NEW tag on a game and the dot beside a player who won an unseen game. It clears to nothing once the mark is acknowledged.

### Neutral
- **Cabinet Black** (#0a0a0f): the page and panel ground.
- **Cabinet Panel** (#12121a): inputs, the dialog, and the surface behind raised controls.
- **Cream Ink** (#f4efdc): primary text, rank numerals, filled rate cells.
- **Soft Ink** (#cfc8ad): secondary text, table headers, commanders, dates.
- **Faint Ink** (#a6a08a): the game count, footer note, and quiet metadata.
- **Row Rule** (#2a2a33): 2px row and section rules; the quiet border.
- **Empty Cell** (#262631): unfilled cells in a win-rate bar.
- **Error Ink** (#ff6b5a): inline validation text and its 2px border, on the cabinet ground. It is feedback, not an action.

### Data
- **Mana White** (#f1ead0), **Mana Blue** (#3b9ae1), **Mana Black** (#1d1b22), **Mana Red** (#ef4b3a), **Mana Green** (#3fa65b): the five color identities, as square pips. Mana Black carries a 1px soft-ink border so it reads on black. Mana Red is the same value as Action Red because it encodes a color, not an action.

### Named Rules
**The One Action Red Rule.** Saturated red sits only on something that can be pressed. If red is not doing a job, it is decoration and must go.

**The Printed Marks Rule.** State is a printed tag, a filled cell or a held mark. No glows, no halos, no colored shadows.

**The Unaltered Card Rule.** A card image is shown whole, at its own aspect: no cropping, filters, overlays or distortion, and nothing drawn over it. Where card images appear, the line "Card images © Wizards of the Coast, LLC. Data provided by Scryfall." sits in the same screen.

## Typography
**Display Font:** Jersey 15 (with ui-monospace, monospace) — a tall, condensed scoreboard face; it carries the title, headings, ranks and scores.
**Body Font:** Pixelify Sans (with ui-monospace, monospace) — a pixel face with a generous x-height, set for reading rather than atmosphere.

### Hierarchy
- **Display** (Jersey 15, 400, 48px / 1 desktop, 40px / 1 mobile, 0.02em): the pod title; section headings step down to 32px. Never used below 24px, with one small exception the table needs: the game-log date column.
- **Score** (Jersey 15, 400): rank numerals at 48px desktop and 36px mobile, wins at 36px, stat numbers at 48px — tabular and fixed-width by nature of the face.
- **Body** (Pixelify Sans, 400, 16px / 1.4): player names, commander names, game lines, form labels at 16px and above.
- **Secondary** (Pixelify Sans, 400, 15px / 1.4, Soft Ink): supporting lines, commander sublines, pairings.
- **Label** (Pixelify Sans, 700, 13px / 1.3, uppercase, 0.08em): table headers, panel labels, tags.

### Named Rules
**The Read-It-First Rule.** The pixel voice is the world, not a costume: no text below 13px, nothing read as body copy below 15px, and no pixel display face under 24px except the game-log date. Long copy stays short; this system reads in lines, not paragraphs.

## Layout
- Content is capped at 1152px with 16px gutters on phones and 24px from the md breakpoint.
- The pod page is a cabinet face with boards on it. The pod's banner is its cover, like the cover photo of a profile: it spans the full width of the frame directly under the top bar, with no gutter and a 2px Row Rule under it, four times as wide as it is tall from the sm breakpoint and five halves on a phone. A roster too large for that width makes the cover wider and shorter, never a crowd that hides itself. Under the cover come the breadcrumb and, for whoever may change the banner, the Change scene action on the same line. The pod band (the title with the pod's three rarest trophies and a "+N" badge beside it, which open the trophy's card, replay its award or lead to the trophy room; the tagline, the privacy tag, the season switcher with All time as its last choice, game count, countdown) and the owner strip sit directly on the patterned ground. Every section below is a board: Cabinet Panel with a 2px Row Rule border and 16px padding on phones, 24px from md. Boards stack with a 24px gap on phones and 40px from md, and the pattern shows only in the gaps and the margins around them.
- The boards run in this order: the pod record (six cells over a 2px rule, then the plaques), the leaderboard, game history across the full width, and the trophy room. Each board opens with its ruled section heading; the record's heading sits one type step lower than the others.
- From 1024px the leaderboard board is two columns: the standings in `minmax(0,1fr)` and a 336px rail of two stat cells, divided by a 2px Row Rule. Below that the rail stacks under the table with a rule between.
- Tables keep fixed column tracks — rank, player, wins, rate — separated by 2px Row Rule lines. On phones the commander, its pips and the game count live inside the player cell so four columns still fit at 390px.
- The front door uses the same 1152px frame with a 320px side panel below 1024px. The create flow is a single 768px column, because each step reads as one short form. Pod settings shares that 768px column, divided into sections by 2px rules.
- Breakpoints follow Tailwind's defaults in use: 640, 768 (game log alignment), 1024 (rail).

### Named Rules
**The Cell Armature Rule.** Bars, pips, rank markers and rules snap to the 2px cell grid. A win rate fills whole cells, never a partial-width fill; the exact percentage sits beside it.

**The Fixed Columns Rule.** Columns do not move when a game's state changes. A flagged game restyles its own row in place, so the table is scannable across states.

## Elevation & Depth
No shadows, no bevels, no embossing: a cabinet screen is flat. Depth is tonal and optical — Cabinet Panel (#12121a) lifts out of Cabinet Black (#0a0a0f), 2px rules divide rows, and the highlight panels use a cream border while the quiet list uses Row Rule. A board is that lift: its ground is Cabinet Panel on the Cabinet Black face, and whatever would sit on the panel inside it — a shelf, a stat cell, an empty state, the open Filters panel — drops back to Cabinet Black through `--surface`, so it still reads as a window. The only overlay is the modal dialog, whose backdrop is `rgb(5 5 9 / 0.82)`.

### Named Rules
**The Flat Screen Rule.** If a surface needs a shadow to separate, it needs a rule or a tonal step instead. Faked physicality (CSS bevels, embossing, stamped metal) is refused.

## Shapes
- Radius is 0 everywhere: buttons, inputs, panels, tags, the dialog, the season select.
- Borders are 2px. Cream borders mark the two highlight panels and the dialog; Row Rule borders mark rows, the quiet panel, and inputs.
- Mana pips are 14px squares on phones and 16px on desktop, with a 1px border on black.
- Win-rate cells are 6×12px at 1px gaps on phones and 8×14px at 2px gaps on desktop.
- Tags are 2px-bordered squares with 2–6px padding.
- Card images in search results are 64px wide at the image's own aspect, unbordered, so nothing touches or covers the art.
- Trophy badges are 16, 32, 48 or 64px, never a size between, because each is drawn on a 16 by 16 plate. A shelf is a flat 2px-bordered board with a 4px ledge and a small bracket at each end.
- Owner-link fields are 3-row textareas with `break-all`, so a long link wraps instead of hiding its key.

### Named Rules
**The No Radius Rule.** Nothing is rounded. A rounded corner would be the only soft shape in a system built from cells.

## Components
**Buttons.** A square 2px-bordered block in Label type, uppercase. Primary is Action Red with Action Ink text and stands 44px on phones, 40px from md; Outline is transparent with a Soft Ink border and Cream Ink text, and its border brightens to cream on hover. Focus is a 2px cream outline at 2px offset; hover deepens the primary fill; disabled drops to 50% opacity. Quiet row actions (Edit, Delete, reorder, Clear commander) are 13px uppercase Outline buttons at 40px; the pod's actions in the owner strip (Pod settings, Invite link, Add player) are square icon keys, 44px on phones and 40px from md, each holding a 32px pixel picture and carrying its name for screen readers and on the tooltip card.

**Panels.** Two kinds. The two season figures, top commander and most paired, are stat cells in the leaderboard board's rail: Cabinet Black on a 2px Row Rule, 16px padded, with a 13px uppercase accent label, a 48px Jersey number and a 15px supporting line. Most paired's number is the pair's games together out of the games of the period, set as 13/22 in Jersey and read by a screen reader as 13 of 22, with "games together" beside it; the period is the season on show, or every season on All time. Highlight panels elsewhere (the owner strip, the dialog, a claim or link box) are 2px cream-bordered. The pairing list panel uses a Row Rule border and 15px rows with 1px Row Rule separators.

**Standings row.** The section is headed Leaderboard. Rank numeral (the pod accent at 1, cream otherwise), player name, an LV tag for a name that has been claimed (and nothing for one that has not), a 14px/16px pip row and the commander's name, and game count on a secondary line, wins right-aligned, and a whole-cell rate bar with its percentage. Every pod, the demo included, opens a player preview from the name; the preview's View full profile is the way to the player's own page, and The row flashes amber for 1.1s when a game is recorded, and holds a 1px Amber square beside the initials until the unseen game is acknowledged. The rows stand in rank order when the table opens: rank comes from the lower bound of the Wilson score of each win rate (95%), then from games played, then from name, so a short strong run cannot outrank a longer record, and a Hint beside "Rank" says so in two sentences. Pressing Wins or Win rate sorts by that column; the Leaderboard heading itself carries no sentence about the order.

**Level tag.** A small printed stamp beside a player's name on the standings, in the previews, on the player's page and on My profile: a 2px Row Rule square with 6px padding, "LV" in 13px Label type in Faint Ink and the figure in Jersey 15 at 15px, in neutral inks and with no fill. It is shown only for a name that has been claimed, since a level belongs to the account behind the name. Nothing stands in its place for an unclaimed name.

**Game history row.** A game is one closed line: an arrow button that says whether the row is open, the date in Jersey at Soft Ink, the winner in uppercase Body with its commander name, the other players as their initials (each carrying its full name for a screen reader), the turn, up to three 16px trophy badges and a count of any more, and a NEW tag in Amber with Cabinet Black text. The columns keep their places. On a phone the same row becomes two short lines, and the arrow button stays at least 44px. Pressing the arrow, or the rest of the row as a shortcut, opens the detail: everyone at the table with their commanders, the players who had a turn 1 Sol Ring (and, for a game recorded before that mark existed, its old tags under "Old tags"), how it was won with its one-sidedness words, the bracket with its current name, the notes, the trophies this game earned, and Edit and Delete for whoever may record. A badge opens the square tooltip with the trophy's name, step and points, and pressing a badge, or a trophy's chip in the detail, plays that award on the award screen; on a touch screen the first tap opens the tooltip and the second plays. A dated list is separated by month headings, five games show at a time behind "Show 5 more", and "Expand all" and "Collapse all" sit beside the list. A row opens by itself when the search finds its text only in the detail, or when the game was just saved.

**Game history controls.** One row above the list: a search field that grows with the space to about 28rem (the "/" key moves to it), a square Season dropdown, a square Sort dropdown and a Filters button. The history's Season picker is its own: it lists the season the page shows, the pod's other seasons newest first, and Every season, and choosing another season changes the history alone while the standings keep the page's season. It is left out while the pod has one season. The Filters panel holds Player, Least turns and Most turns, with Clear all inside it; the button reads "Filters · 2" and the panel opens by itself when a filter is set. The turn filters are number fields with square minus and plus buttons. The heading reads "22 games · Sep–Dec 2026", with Mark all seen and Export CSV at its right. Fields are Row Rule bordered, Cabinet ground, 16px text, 44px on phones and 40px from md; focus replaces the border with cream. Export appears only for whoever may record, covers every game in the pod rather than the filtered list, and a refusal prints in a 2px Error Ink box while success says "CSV downloaded." in Faint Ink. Every choice lives in the address — `q`, `player`, `minTurn`, `maxTurn`, `sort`, and `scope` as `all` or a season id, beside the page's own `season`, which may be `all` for All time — so a reload or a shared link keeps the same history. Changing the page's season, or saving a game, returns the history to that season. On All time the page has no single season, so the history opens on Every season and its picker leaves out its first choice.

**Player preview.** A non-modal panel with a 2px Cream Ink border on a Cabinet Panel ground, opened 320ms after hover or keyboard focus and held open by click; Escape, a second click, or a click outside closes it. It never covers the name that opened it: it sits 8px below that name, or above it when the space below is short, and caps its height to the viewport. The panel wears the player's accent, or the pod's when they have chosen none. It prints the name, its LV tag for a claimed name and the Claimed tag, the usual commander and its mana cost, three cells for all-season games, wins and win rate, the top three commanders with wins-in-games, then Trophy points and up to three earned player trophies. Its footer carries View full profile, which leads to the player page, and Show only this player's games, which filters the history; both are Outline actions. One record is fetched for a player on first open and kept for the rest of the page visit; loading and refusal states are a plain 15px line or an Error Ink box.

**Inputs.** The season select and the date field are 2px Row Rule bordered, Cabinet Panel ground, 16px text, 40px tall; focus replaces the border with cream. Text fields, search fields and textareas follow the same border and ground; textareas take three rows and wrap their content. Checkboxes and radio options are square: a 20px box that fills Arcade Gold with a 4px Cabinet Panel inset when checked; a chosen option such as the winner takes a gold border and a 10% gold tint.

**Themed controls.** The pod page's dropdowns — the season switch, the history's Season, Player and Sort — are square fields with a 2px border and a small stepped caret, opening a square panel on the cabinet ground in place of the browser's list. The highlighted choice carries a small cursor block in the pod's accent and the chosen one takes the gold frame used for a chosen option; the arrow keys, Home, End, typing to jump and Escape all behave as in any dropdown, and a change plays the existing quiet tick. Number fields carry square minus and plus buttons beside the field. Tooltips are square 2px-bordered cards on the cabinet ground, used for trophy details and for explaining a figure; they open on hover, keyboard focus and a tap, close with Escape, never cover what they explain, and the icon inside one is named with the trophy's name and step. A figure or tag that needs a sentence to explain it carries a Hint instead of the sentence: a 20px square question mark in Label type that opens the same card. The pod band's privacy tag is itself the trigger for who can see the games, and the Season label, the owner strip's statement and the trophy room's points each carry a Hint. Section headings end in a 2px rule that runs to the right edge, like the head of a score table, with quiet controls after it.

**Bracket.** A game's bracket is a number from 1.0 to 5.0 that moves in tenths. The five whole numbers are the brackets Wizards of the Coast names (1 Exhibition, 2 Battlecruiser, 3 Clash, 4 High-Power, 5 Unlimited), and a table usually sits between two of them. The record form sets it with the fine square slider: a line under it names the position in the words players use ("Clash", "Low Clash", "High Battlecruiser" or "Between Battlecruiser and Clash") and says what that bracket expects of a table. A game's detail prints "Bracket 2.7 · High Battlecruiser" or "No bracket recorded", the CSV export carries the number in its own column, and the statistics page counts a game toward the whole bracket it is nearest, with a dead heat going to the stronger one. The app stores only the number, because the names belong to Wizards of the Coast.

**Sliders.** Two square sliders on the cabinet ground, both optional. A stepped one is a row of whole cells, one per value, filled with Arcade Gold from the left like a row of stars and each printing its number; it snaps to whole values and sets the one-sidedness. A fine one is a 2px Soft Ink-ruled bar on Empty Cell that fills with Arcade Gold up to a 16px Cream Ink thumb, notched at its named stops, with their numbers under the notches and their names under the numbers where there is room; it sets the bracket. The chosen value stands in Jersey at the right of the label, with its meaning in a Secondary line under the control. Until a slider is touched its bar or cells stay empty, its thumb is hollow, the figure reads "—" and the line says "Not recorded"; the first touch records the value under the thumb, and Clear returns to the empty state. Focus is the 2px cream outline.

**Dialog.** Native modal, square, 2px cream border, Cabinet Panel ground, max 576px wide and the viewport height minus 32px. Label headings, 16px fields, inline red-bordered error text, and a sticky action row so Save stays reachable while the form scrolls. The form explains nothing that its controls already show: a label per field, and the game's season as "Season 3" under the heading. The date and the turn share a row from 640px; the turn is a number box between a left and a right arrow, the log's stepped chevron one size larger, which step by one while the number can also be typed. At the table is one list with one row per player, so no name appears twice: a checkbox seats the player and the row opens with their commander and its mana cost, and Change (with Use usual once the commander differs from the usual one). A Won tag stands at the right of a seated row; the winner's tag is filled gold and the winner's row takes the gold frame and tint. A Turn 1 Sol Ring tag stands at the left of the row's second line, in the same printed style, and marks that player as the one who had it. How it was won starts from one line, with the placeholder "Turn 1 Sol Ring into Arcane Signet into Krenko :'0". How it was won and Notes are text boxes that grow with what is written, from one line and from three. A new game opens at the bracket the pod played at last: the one on the newest game that has a bracket, over every season. The slider starts there, the arrow keys or a touch move it, and Clear empties it; the offer is not put back in that opening. A game being edited shows its own bracket.

**Season countdown.** A 2px Row Rule box beside the season switcher: a 13px uppercase Soft Ink label, then Jersey 15 numerals in cells of days, hours, minutes and seconds, each with a 13px uppercase unit. It ticks in whole seconds. With reduced motion the seconds drop out and it checks the clock every half minute; when the season has ended the box says so and offers the next season as an Outline action. The same box appears on the demo pod. It is left out on All time, which has no single season to count down to.

**The season switch.** The pod band's Season menu lists the pod's seasons newest first and ends with All time. One season shows that season's standings, top commander and most-paired pair; All time shows them over every season together, with the game count and the footer saying "all time".

**Owner strip.** Directly under the pod band whenever the API says the caller may record: a 2px Cream Ink bordered bar with "You own this pod." or "You can record games here." in Body, a quiet 15px line naming the owner key or the signed-in account, then three icon actions at the right: Pod settings (owners only), Invite link (only while this browser holds the key; it copies the owner link, which still works like a password) and Add player. On phones the actions drop to their own row.

**Commander search.** A labeled 44px field, then a Row Rule bordered panel. Results are 2px-separated rows: the Scryfall small image at 64px wide with natural height, then the card name, a Secondary line of mana pips and the mana cost as real Mana-font symbols, then type line and artist in 13px Faint Ink. A generic cost prints as a plain number at symbol height. The focused option takes the accent ground. The Scryfall credit sits between the count and the results, on screen with the images. The list is capped at `min(18rem, 32dvh)` and scrolls itself; the panel scrolls into the window when results open, and the keyboard keeps the highlighted card in view. A search runs 250ms after the last keystroke and a newer query cancels the older request.

**Commander marks.** Wherever a card is shown as a commander (the standings, game history, statistics, player previews, the player and create pages, settings and the record form), it is shown by its name with its mana pips or its mana cost; commanders are never drawn as pixel sprites, and the Keyrune set symbols are switched off on these screens. A commander's name opens the commander card: a square card with a 2px Cream Ink border on Cabinet Panel, holding Scryfall's small picture of the whole card at its own 146 by 204, the name, the set name, the type line, the mana cost as real Mana symbols (generic numbers as plain text) on its own row, an Outline "Open on Scryfall" action, and the line "Card images © Wizards of the Coast, LLC. Data provided by Scryfall." It opens on hover, on keyboard focus and on a tap, stays inside the window, and closes with Escape or when the pointer leaves. With a mouse, pressing the name opens the card's page on scryfall.com in a new tab; on a touch screen the first tap opens the card and its own link is the way on. A card with no stored Scryfall address shows a name that is not a link; the address is never guessed. Inside the commander search the name does not open Scryfall, so a press still picks the card, and the card's own link is the way on from there.

**Empty states.** A Row Rule bordered panel on the cabinet black with a 24–32px Jersey title, one short 15px line of explanation, and at most one action. The recorder's version of the first-game state carries the primary Record a game button; everyone else gets "No games recorded yet". A season with no games says "No games in <season>" and points at the history's season picker. A filtered history with no matches says "No games match these choices" and offers Clear everything. The private game log says only the owner and members see the games.

**Status screens.** Loading is a Row Rule panel with a blinking 14px Amber square and a 13px uppercase label. A failed request is a 2px Error Ink bordered panel with the message in Body and a Try again action. An unknown pod is a whole screen with the display heading, one line, and Back to the front door plus the demo.

**Create flow.** A 768px column with a numbered step strip between 2px rules (the numbers carry sequence, not decoration), then one panel of content per step. Privacy is two full-width radio rows that take a gold border and gold tint when chosen. The owner link is a 3-row textarea so the whole link wraps on a phone; the warning is a 16px line block, and "Go to my pod" stays disabled until the "I have saved my pod link" checkbox is ticked. Only the owner link box takes the 2px Cream Ink highlight border; the warning, the shareable pod link and the checkbox sit under Row Rule borders. Back is held on the link step while the link is unsaved: a same-address history entry absorbs it and an Amber-bordered notice says why. The created link is also kept in the tab's sessionStorage, so if the visitor still gets out and returns, step 3 is shown again with "This tab still had the pod you made"; opening the pod clears it.

**Pod settings.** The owner's page: its breadcrumb, then a 768px column of sections separated by 2px Row Rule, each with a Jersey 30px heading. Pod details reuses the create flow's fields and privacy rows, with Save details as the one fixed Action Red button and a quiet saved/unsaved line. The look follows: six accent squares and four pattern squares, each showing its own swatch or miniature pattern, above a small preview of a heading and line in the chosen dress; Save look uses the chosen accent and saves both through PATCH. Players are rows on Row Rule: a 44px name field with a 40px Save name, the usual commander with its pips plus Change/Clear actions, and Remove only for a player with no recorded games; a played player prints "Has played games, so this player cannot be removed. Rename them instead." A refused removal (409) puts the API's message in a 2px Error Ink box, fills the player in as played and focuses the name field, so renaming is the offered next step. Claimed names follows: one row per roster name with "Claimed by an account." or "Not claimed yet.", New personal link as an Outline action, and Unlink name only when it is claimed. Under a name that is not claimed stands a Link by IGN field with a Link name action: the owner types an account's IGN, and the name is claimed by that account, which joins the pod as a member, as a used personal link would make it. A new link opens a Cream Ink-bordered panel under its row with a 3-row `break-all` textarea, a Copy link action and Done; it is shown once. Keep this pod safe attaches the pod to the signed-in account (Attach this pod to my account) or says it is already attached; signed out, it offers Sign in and Create an account and returns to this page. Members lists each account with its display name, its IGN, its email, a role select and Remove, above a three-cell legend of Owner, Recorder and Member; your own account has no controls and says another owner can change it. A bordered Add an account by email form above the list takes the account's email, a role select and Add account; no-account and already-a-member refusals print beside the email or above the action. The owner link sits in the Cream Ink highlight panel with Invite link; "This browser" holds the Outline Forget the owner key action, confirmed in a destructive dialog. Both owner-link sections appear only while this browser holds the key.

**Account header.** Every top bar carries a Pods link after the wordmark and ends in the account corner, with the sound switch immediately before it. Signed out the corner is one quiet 13px Sign in link. Signed in it prints the account's display name in Cream Ink, then My profile and Sign out as quiet 13px labels; the name truncates rather than pushing the bar wider, and Sign out reloads the page so nothing the account could see lingers. The sound switch is the same square Outline control at 44px on phones and 40px from md. On the demo the corner is a quiet "Demo" label instead, so the page makes no session request.

**Sign in and sign up.** A 768px column with a display heading, one short paragraph and a 2px Cream Ink-bordered form. Sign up asks for a display name, an IGN, an email and a password; sign in asks only for email and password. The IGN field checks its rules as the visitor types and asks whether the handle is free, saying so in its own box: "Checking that IGN...", "That IGN is free." or "That IGN is taken. Try another." An IGN has 3 to 20 characters (letters, digits, a hyphen or an underscore, and no spaces) and is unique ignoring case; the casing the person typed is what is shown. Errors sit in 2px Error Ink boxes beside the field they belong to, and an auth-server refusal that names no field sits above the actions. The submit is the one Action Red button; the other auth page is offered as a quiet underlined line. Both screens return to the page the visitor came from, never to an outside address, and never loop back to the auth pages themselves.

**Choose your IGN.** A page at `/welcome` for an account that has no IGN yet, which it meets after its next sign-in before anything else in the account: a 768px column with a 2px Cream Ink-bordered form holding the display name (filled in with the one it has), the same IGN field as sign-up, "Save and continue" as the one Action Red button, and the account's email beneath. Sign-out is the account corner's. Once the IGN is chosen the account is never asked again, and it returns to the page it was going to. My profile and the claim page wait behind this step.

**Personal link and claim page.** A personal link is a player address with `#claim=<token>`; the token is kept only in this tab's sessionStorage, the fragment is stripped before the page draws, and the browser moves on to `/p/<slug>/players/<id>/claim`. The claim page is a 768px column: "Claim <name>", one paragraph about what claiming means, and a Cream Ink-bordered panel that changes with the state. Signed out it offers Sign in and Create an account, returning to the same claim. Signed in it offers the one Action Red claim button. Claimed by you, already claimed by someone else, a spent link and a missing token each get their own plain panel and a way back to the player page. The token is never printed, linked or put in a request body.

**Pod banner.** Every pod has one banner, and it is the pod's cover: at the top of the pod page, again at the top of each of its player pages, and as a strip for each pod on My profile. It is drawn in whole cells, 40 rows tall and as many columns as its shape or its roster needs, whichever is wider, so a figure is never stretched and never cut off. As a cover it is four times as wide as it is tall from the sm breakpoint and five halves on a phone; on a player's page three to one and five halves; as a strip four and a half to one. Seven scenes are drawn by rule from a hash: Plains, Island, Swamp, Mountain, Forest, a City at night and Blind Eternities, the dark with a grid floor and a pool of light, where every pod starts. Each has flat bands of sky, a far layer on the horizon and a ground with a darker front strip. Every name on the roster stands on the lip of the ground, side by side in roster order, each 16 by 24 cells on a one-row shadow: the character of the account that claimed the name, or, for a name nobody has claimed or whose account has chosen no character, a blank slate. Eight characters are drawn by hand and share one body: Planeswalker, Wizard, Knight, Goblin, Elf, Vampire, Zombie and Rogue. Their cloth takes the accent of that name in that pod, the player's own or else the pod's, in a main and a darker step, while skin, metal and leather keep fixed inks and a character may recolor a role, as the goblin does its skin. The blank slate is a still shadow outlined in a rim the scene supplies, with a question mark floating above it in the pod's accent. Up to four figures stand with two cells of air between them, up to eight shoulder to shoulder, and a larger roster overlaps by two cells at the edges. Figures idle with the one-cell bob and the blink, each at its own phase; the blank slate does not move, and reduced motion stops all of it. The banner is one SVG with a path per color and takes no text; it is described to screen readers in one sentence, such as "Thursday Night Pod in the City: Alex as a Vampire, Sam as a Goblin and one name still to be claimed". On the pod page, anyone with a role in the pod, a claimed name there or the owner key sees a Change scene action under the cover; it opens a panel of the seven scene thumbnails, and a choice is saved at once.

**Player page.** A roster name's page in one pod, public even for a private pod and read-only for everyone: a 1152px page that opens with its breadcrumb, then the pod's banner, the name with its LV tag, a Claimed tag, the name's line, and the usual commander and its mana cost, then three stat cells for games, wins and win rate (whole-cell bar). For a claimed name a row of facts follows the usual commander: the title, the experience over every pod, how many points are left to the next level, and the person's IGN in the casing they typed; an unclaimed name has no such row. Seasons, Most shared table and Commanders follow in two columns on desktop, one on phones. Every tablemate links to their own page. The player's Trophy case follows across the bottom: points, then the the player's earned trophies as 32px icons on a shelf. Any earned badge replays its award. The name's accent paints the wins figure and the section names; without one it inherits the pod's. The line and the accent are changed by the account that claimed the name, on My profile, never here.

**Trophy room.** The last board of the pod page, headed "Trophy room" with its rule. On one row from the md width, the pod's points stand on the left and the pod's own trophies on their shelf on the right; on a phone the shelf stacks under the points. The pod's points are its own trophies plus the trophies its players earned in this pod: a 48px Jersey number with "pod points" beside it, and a Hint beside the figure opens the card that says so and that a player's trophies from their other pods never count. Trophies stand on flat pixel shelves as 32px icons, always: a board on the cabinet black (`--surface`) inside a 2px Row Rule, the badges standing on a 4px ledge with a small bracket at each end, and no shadow, bevel or gradient. Hover, keyboard focus or a tap shows a square card with the trophy's name, step, points and, once five pods are ranked, how many pods hold it. Pressing an earned trophy plays its award; on a phone the first tap shows the card and the second plays the award. Only earned trophies are drawn or sent to the browser: there is no row of trophies still to earn and no switch. Every badge is a multiple of 16px, drawn on a 16 by 16 plate. The Players list gives each roster name one shelf of its own, with the name linked to the player's page and that player's own points on the same line; the player page uses the same shelves for one player's trophies.

**Pod record.** The first board of the pod page, made of six cells over every season: Games (with game nights), Trophies (with pod points), Average bracket (one decimal, "Not recorded yet" until a game has one, with "From N games with a bracket"), Seasons (with "Since January 2025"), Most wins (the player with the most wins, chosen on wins alone whatever the ranking, with "Name · 39% of all wins") and Among pods (the pod's place on the board of pods, with "Of 14 pods", or "Needs 5 games to rank"). The cells are windows on the cabinet black, separated by 2px Row Rule lines with no frame of their own; each holds a 48px Jersey numeral over a 13px uppercase label and one 15px line beneath. Under them sit up to two small plaques: top win rate (with ten games) and longest run of wins. A figure that needs more games says so in plain words. "More statistics" sits at the right of the board's heading and leads to the statistics page. On a phone the cells form two columns.

**Statistics page.** A public page at `/p/:slug/stats`, with the demo's at `/demo/stats`, over the same 1152px frame. It opens with its breadcrumb and the display heading "Statistics"; one line names the pod. Sections are separated by their ruled headings: Seasons (games, game nights, different winners, average turn and average bracket), Commanders (name, games, wins, whole-cell rate and who plays it), Head to head (the games each pair shared and how many each won), Played most with, How long games run and Brackets (both drawn as whole cells with their count), Turn 1 Sol Ring (how many games each player had one, most first), Runs of wins, the busiest nights and the favorite weekday. For an outsider on a private pod the figures that name or count days of play are left out rather than printed as zero, and the page says why.

**My profile.** The only profile page, and the signed-in account's home, dressed in the default gold. It opens with the display name and its LV tag, the IGN, the title, the experience and the points left to the next level, with the email as a quiet line, and then three sections with ruled headings. Your character shows the account's character, or the shadow, in a bordered panel beside a sentence saying where it stands and that only the account can change it, then the character grid: Shadow first, then the eight characters as thumbnails in the gold accent, each with its name. A choice is saved as soon as it is made, and a quiet status line says so. Your pods has one row per pod. Each row opens with that pod's banner as a strip that leads to the pod page. Under the banner sit the pod link, a 2px role tag, the pod's privacy, the role's explanation in plain words, and the claimed roster name linked to its player page with its record on the same line. An Edit name action opens a Cream Ink-bordered form in the pod's own accent: a 120-character line, an accent grid with a "Use the pod's" choice, and Save name. A pod the account has no name in says "No roster name claimed yet." and offers no form. Your record holds three cells for games, wins and win rate over every pod together, then one line per pod with the claimed name, the pod and that name's record there, linking to the player page for the detail. An account with no pods sees the character grid and a panel offering Create a pod and the demo. Signed out, the page is a panel offering Sign in and Create an account.

**Pods.** A 960px column headed "Pods", with an All time / This season switch as two square labels under a 2px rule; the chosen one takes the gold frame. The table ranks pods by their pod points, which are the pod's own trophies plus the trophies its players earned in that pod: a Jersey rank (gold at one), the linked pod name with its privacy, player count and tagline in a Faint Ink subline, then Pod points, games and trophies. Below 640px the same rows become a stacked list: rank, linked name, privacy and player count, then pod points, games and trophies in a wrapped line. The note above says only pods with five recorded games are listed; an empty board says the same in a bordered panel.

**Award screen.** The other agent's full-screen trophy scene is played from the pod and player pages. A save or edit passes the API's awards straight in; an empty list draws nothing. Pressing an earned trophy in either trophy case replays that one award on its own, and so does a trophy a game earned in the game history. Continue or Skip calls back to clear the list.

**Developer trophy gallery.** A development-only page at `/dev/trophies`, never linked and left out of a production build. Every trophy in the decided list appears grouped by category with its sentence, owner and steps, under a 2px Amber-bordered note that marks the page as a developer tool. A built trophy shows the chosen step's badge beside the locked badge, a square step chooser carrying each step's own badge and points, and an Outline Play award action; a trophy that is not built says so and carries no art to play. Play all, the page's one Action Red button, runs every built trophy's lowest step on the award screen. It calls no API.

**Demo pod.** The made-up Thursday Night Pod now runs the same screen as a real pod with a long history: 37 games across six seasons, from 2025-01 to 2026-09. Its trophies are computed from those games with the shared trophy rules, not fetched: 13 trophies of its own and player trophies for all six names; the trophies it has not earned are not shown. Its pod record is worked out with the shared rules from its own games, with a fixed sample rarity and a fixed sample place among pods (2nd of 14), both marked as sample data in the footer. The trophy room is the real component, with the same shelves, points and replay buttons; its three rarest trophies and a "+10" badge stand beside its name. Its own statistics page lives at `/demo/stats` and uses the same statistics view. Its look is the default gold grid, and its banner is set in the City. Alex, Priya, Sam, Maya and Theo are claimed names, and each stands in the banner as its account's character: a Vampire, a Wizard, a Goblin, a Zombie and a Knight. Alex and Priya add their own line and accent. Jordan is unclaimed, so a shadow with a question mark stands in. The game history uses the same search, filters, seasons and sorts from the shared rules, keeps its choices in the address, and opens the same player preview from its own games and trophies; it offers no CSV export. Every player name in that preview reaches `/demo/players/<id>`, a demo player page built from the shared player body and `computePlayerOverview`; each demo player's trophy case comes from the demo's computed states. The demo header replaces the account corner with a plain "Demo" label, so the page never asks the API for a session, and nothing on it calls the API at all. Its footer still says the games and trophies are sample data and that nothing is saved. Every player name in that preview reaches `/demo/players/<id>`, a demo player page built from the shared player body and `computePlayerOverview`; each demo player's trophy case comes from the demo's computed states. The demo header replaces the account corner with a plain "Demo" label, so the page never asks the API for a session, and nothing on it calls the API at all. Its footer still says the games and trophies are sample data and that nothing is saved.

**Interface sounds.** The sound switch sits in every top bar and is on by default. A saved game and a finished CSV export play the small upward save chime; changing the season, the player, the season scope or the sort plays one quiet tick; copying a link does the same. Typing in the search field and the turn boxes does not tick on every keystroke. Every sound is silent while the switch is off.

**Section outline.** The pod page, a player's page and the settings page carry a floating outline of their sections: a column of 24px square targets with 12px marks, fixed 20px from the right edge and 16px from the bottom, on Cabinet Panel inside a 2px Row Rule. The mark of the section on screen is filled with the pod's accent and the others are outlined. Hovering or focusing a target opens the card with the section's name. Pressing it brings the section's heading to 12px under the top edge and leaves keyboard focus there, without changing the address; the scroll is immediate under reduced motion. The outline stays hidden while a dialog or the award screen is open, and on a page short enough not to scroll. Below 1240px on the pod pages, 960px on the player pages and 840px on the settings, the page keeps a 52px lane free at its right so the outline never covers a control.

**Navigation and footer.** Every page but the front door opens with a breadcrumb: a 13px uppercase trail in Soft Ink, each step a link that brightens to cream, separated by a small stepped pixel chevron, with the page on screen in Cream Ink and marked as the current page. The trail reads "Home", then the pod's name, then the page: "Home › Thursday Night Pod › Statistics", "Home › Thursday Night Pod › Settings", "Home › Thursday Night Pod › Alex"; the demo pod's pages say "Demo pod" for their pod. A trail that would leave an unsaved owner link behind asks first, as the wordmark does. Section anchors are 13px uppercase Soft Ink labels that brighten to cream. The wordmark is the only fixed gold text outside the table. The pod's anchors include Trophies, and Pods sits beside the wordmark on every screen. The footer states the pod's game count for the season in Faint Ink. Every footer also carries one quiet line: "Mana and Keyrune fonts by Andrew Gioia." The demo pod labels itself as sample data in its footer and says that nothing is saved. The create flow's footer states that a pod belongs to whoever holds its owner link. The Pods board's footer repeats the five-game floor.

## Do's and Don'ts

### Do:
- **Do** keep red (#ef4b3a) exclusively for actions that can be pressed.
- **Do** use Arcade Gold (#f2c14e) only for rank one, the wordmark, and the frame of a chosen option.
- **Do** draw win rates in whole cells and put the exact percentage beside the bar.
- **Do** hold a NEW mark until it is acknowledged.
- **Do** set body text in Pixelify Sans at 16px (15px for secondary) and reserve Jersey 15 for 24px and above.
- **Do** keep every border at 2px and every radius at 0.
- **Do** show card images whole at their own aspect and keep the Scryfall credit in the same screen.
- **Do** label sample data in the demo pod's band and footer; real pod pages say whether the pod is public or private.
- **Do** keep primary actions at least 44px tall on phones; quiet row actions may be 40px.
- **Do** keep a created pod's owner link recoverable in the tab until the visitor opens the pod.
- **Do** ask for the turn a game ended on and keep old games' missing turn visible as "Turn not recorded" until they are edited.
- **Do** keep a personal link's token in this tab and send it only in the claim header; strip it from the address before drawing.
- **Do** show the signed-in account's display name in the header, with My profile and Sign out beside it.
- **Do** show only trophies that have been earned: an unearned trophy has no badge, no name and no place on a shelf, and only the developer's gallery shows the rest.
- **Do** give the floating outline a lane of its own, so it never sits on a control.
- **Do** keep a switched-off trophy's badge in the case and take its points to zero, rather than deleting its history.
- **Do** compute the demo's trophies from its own sample games and keep the demo header free of API calls.
- **Do** keep the history's search, filters, season and sort in the address, so a shared link opens the same list.
- **Do** keep the player preview clear of the name that opened it and give Escape and clicks outside the same closing job.
- **Do** set each section of the pod page on its own board, and let a shelf or cell inside a board drop back to the cabinet black.
- **Do** keep a helper sentence in a Hint's card rather than on the page, and leave the page to its figures, names and actions.
- **Do** paint the first-place rank, the section headings and the pod's main action in the chosen accent; keep body text, rules and panels on the cream and soft inks.
- **Do** pair every commander's name with its card on hover and its link to Scryfall, and use the mana symbols where a cost is shown.
- **Do** keep every pattern at a strength that leaves text readable, and offer none as a real choice.
- **Do** let an account choose its own character, and set the line and accent of each name it has claimed, without needing a role in the pod.
- **Do** draw the banner in whole cells with flat colors, and let a wide roster make the banner wider rather than hide a figure.
- **Do** keep the blank slate still and quiet: a shadow, a question mark in the player's accent, and nothing else.
- **Do** keep every dropdown's arrow keys, Home, End, typing to jump and Escape working as visitors expect.
- **Do** name every trophy badge with its trophy and step, whether its card is showing or not.
- **Do** show a trophy's "held by" count only once five pods are ranked.

### Don't:
- **Don't** add rounded corners, shadows, bevels, gradients, or glows — the screen is flat.
- **Don't** use cream or other tinted text on Action Red; Action Ink exists for contrast.
- **Don't** use the mana pips as decoration; they encode color identity.
- **Don't** tint body text, rules or panel grounds with the pod accent, and don't let a pattern run at full strength.
- **Don't** crop, filter or redraw the Scryfall card image, or draw anything over it.
- **Don't** float a control over anything that can be pressed.
- **Don't** let pixel type drop below 13px, or set paragraphs in a pixel display face.
- **Don't** copy card frames, parchment textures, or the Magic logo; the world is a screen, not a card.
- **Don't** crop, filter, mask or overlay a card image, and don't show one without the Scryfall credit.
- **Don't** put a claim token, an owner key or a password in a URL, a query string or a page body.
- **Don't** make a signed-out visitor sign in before reading a pod, its standings, its statistics or a player page.
- **Don't** show a secret trophy's name or point value before it is earned.
- **Don't** replay a locked trophy or show it as earned.
