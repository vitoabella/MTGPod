# Design brief: the main pod screen, turned up

Changed again on 17 December 2026: the owner asked for less text and more pictures, Magic's borders and frames, more pixel art drawn by one set of rules, the players' characters beside their names, and the top three commanders as framed card art. Those decisions are recorded in `docs/plan.md` under "The pod screen as cards, with the pod's own pixel art", and they replace what this brief says about the boards' look, the two figures beside the standings and the sizes of badges.

Changed after the build, on the evening of 16 December 2026: the owner's later decisions are recorded in `docs/plan.md` under the phase "The main pod screen, turned up". They replace what this brief says about commander sprites and set symbols, the name "High scores", trophy switches, the "Still to earn" row, the density switch, how pod points are counted, highlighting a player's games, the text buttons of the owner strip and the flavor tags.

Status: built. The plan is the phase "The main pod screen, turned up" in `docs/plan.md`, which records the owner's decisions on the open questions and what was left out.

## 1. Job and audience

- **Who:** the pod's owner and its players, on a phone at the table right after
  a game and on a laptop that night. Other pods browse the same page.
- **What they need:** see in one look how strong and how long-running this pod
  is, who leads the season, what happened in the last games and which trophies
  the pod holds. Then record the next game.
- **Visitor mode:** Operate. The page is a working screen first.
- **The rule for "a lot, without too much":** loud where the pod shows off (the
  pod record, the trophy room, the section headings) and calm where the visitor
  works (game rows, search, filters, forms). Something moves only to show a
  change: a new game, the countdown, a saved game, an opened row.

## 2. Outcome and proof

- **The visitor can:** read the pod's record and the season's leader on the
  first screen, open a game to read what happened, find a game with the search,
  and record a game.
- **Success looks like:**
  - The trophy room is reached within about two screens on a 37-game history.
    Today it starts about 4,600 px down the 6,200 px demo page.
  - The history controls take one row when closed. Today the block is about
    280 px tall.
  - A closed game is one line. Today each game takes four to six lines, about
    130 to 170 px.
  - A pod with few trophies shows each one in full, and a pod with many stays
    easy to scan.
- **Evidence:** the demo pod (37 games in six seasons, 13 pod trophies and 22
  player trophies) stands in for a long history. A new pod with one game and
  three trophies stands in for a short one.

## 3. Direction

The world stays "The High-Score Cabinet". The page reads as the cabinet's own
screen: a record board at the top, the high-score table, a tape of games and a
trophy room.

Page order from top to bottom:

1. Top bar.
2. Pod name, with the season switch (whose last choice is All time) and the
   season countdown.
3. **The pod record** (new).
4. High scores, with the season's highlight panels beside it.
5. Game history.
6. **The trophy room** (the trophy case, rebuilt).
7. Footer.

First screen on a laptop:

```
 THURSDAY NIGHT POD                     Season [ Sep–Dec 2026 ▾ ]  22 games played
 Commander games, recorded by hand after play
 ┌───────────┬───────────┬───────────┬───────────┬───────────┬───────────┐
 │ GAMES     │ TROPHIES  │ AVG BRACKET│ SEASONS   │ MOST WINS │ LEADERBOARD│
 │ 37        │ 35        │ 3.4       │ 6         │ 7  Sam    │ 2nd       │
 │ 24 nights │ 5,400 pts │ 30 games  │ since 2025│ 39% of all│ of 14 pods│
 ├───────────┴───────────┴───────────┴───────────┴───────────┴───────────┤
 │ TOP WIN RATE Priya · 40% │ LONGEST STREAK Alex · 4 │ RAREST Elder Dragon │
 └────────────────────────────────────────────────────────────────────────┘
 HIGH SCORES ──────────────────────────────────────────────
```

The figures in this sketch and in the table below are examples to show the
shape. They are not the demo pod's real numbers.

## 4. The pod record (new band)

A full-width band of large numerals, worked out over every season. Each cell
is a 48 px numeral over a 13 px uppercase label and one 15 px line beneath.

| Cell | Numeral | Line beneath |
| --- | --- | --- |
| Games | 37 | 24 game nights |
| Trophies | 35 | 5,400 pod points |
| Average bracket | 3.4 | From 30 games with a bracket |
| Seasons | 6 | Since January 2025 |
| Most wins | 7 | Sam · 39% of all wins |
| Leaderboard | 2nd | Of 14 pods |

- **Most wins** is the fun statistic the owner asked for: who won the most and
  what share of all wins that is. The share is the player's wins divided by
  every game, because each game has one winner.
- **Average bracket** is the mean bracket of the games that have one. Until a
  game has a bracket the cell says "Not recorded yet".
- **Leaderboard** is the pod's place among pods with at least five games. A pod
  with fewer says "Needs 5 games to rank".
- Beneath the cells, three small plaques: top win rate (with at least 10
  games), longest run of wins, and the rarest trophy. The rarest trophy shows
  its badge, its name and how many pods hold it, and links to the trophy room.
- A quiet "More statistics" link leads to the statistics page (section 8).
- **On a phone:** the first four cells form a two-by-two grid, and seasons and
  leaderboard place share one line.

## 5. The trophy room (the trophy case, rebuilt)

The trophies stand on shelves. How much each trophy shows depends on how many
trophies the case holds. The count is every earned trophy shown there: the
pod's own and its players'.

- **Fewer than 10 trophies, full glory:** each trophy stands on its shelf as a
  64 px badge, with a plaque underneath naming it, its step ("50 games") and
  its points.
- **10 or more trophies, icon shelf:** each trophy stands on its shelf as a
  32 px badge with no text. Hovering, keyboard focus or a tap shows the plaque
  as a small card: name, step, points and how many pods hold it.
- Pressing an earned trophy plays its award, as today. On a phone the first tap
  shows the card and the second plays the award.
- An optional switch at the heading, "Show details" or "Icons only", overrides
  the threshold, and the browser remembers the choice.
- Locked trophies no longer take a tile each. They sit together in one quiet
  row, "Still to earn", as small locked plates. A secret trophy stays a closed
  square with no name and no points.
- A switched-off trophy keeps its badge, reads "switched off" and counts zero,
  as today.
- Players keep one shelf each: the name (a link to the player's page), the
  player's points, and that player's trophies on the shelf.
- The player's page uses the same shelves for one player's trophies.

How the shelf is drawn: as pixels on the screen, not as a real object. A back
board one step lighter than the page, inside a 2 px rule, and a 4 px ledge under
the badges with a small bracket at each end. It is flat: no shadow, bevel,
gradient or wood texture, because the design rule says the screen is flat.

```
 ┌──────────────────────────────────────────────────────────┐
 │ ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ │
 │ ░░░ [badge] ░░░░░░░░░ [badge] ░░░░░░░░░ [badge] ░░░░░░░░ │
 │ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓ │
 │ ░ RULE 0 ░░░░░░░░░ THE 99 ░░░░░░░░░ ELDER DRAGON ░░░░░░░ │
 └──────────────────────────────────────────────────────────┘
```

Badges are drawn on a 16 by 16 plate, so their sizes become 16, 32, 48 or 64 px.
A size between those scales the plate by a fraction and makes its pixels
uneven.

An icon is never only a picture to a screen reader: each one is named with the
trophy's name and its step, whether or not the card is showing.

## 6. The game history

Each game is one short line that opens to show its details.

```
▸ 14 Dec  PRIYA · Atraxa, Praetors' Voice   vs ALE SAM MAYA   turn 6   ★★   NEW

▾ 10 Dec  ALEX · Edgar Markov               vs JOR SAM THEO   turn 9   ★
    At the table: PRIYA · Atraxa, Praetors' Voice · Won
                   ALEX · Edgar Markov · SAM · Krenko, Mob Boss · MAYA · Meren
    Flavor: Turn 1 Sol Ring
    How it was won: Poison counters · A close game
    Trophies: Turn 1 Sol Ring (10 games) · Sam: Boogeyman
    Edit · Delete
```

- **The closed row** (changed on 17 December 2026): the toggle, the date, the
  winner's portrait, the winner's name with the NEW tag, the commander, the
  other players as portraits, the turn the game ended on, and the awards. At
  most four trophies show; when a game earned more, three show with a badge
  counting the rest, which lists them on hover. Every column keeps its place
  from one row to the next. On a tablet the row takes two lines and on a
  phone four.
- **On a laptop the history uses the full width of the page**, under the
  standings and the highlight panels, so a row fits on one line. Today the
  history keeps to the left column, about 735 px wide, and the space beside it
  stays empty down the whole list.
- **The detail:** everyone at the table with their commander, the flavor tags,
  how it was won and how one-sided it was, the notes, the trophies with their
  names, and Edit and Delete for whoever may record.
- Pressing the row, or its arrow button, opens and closes the detail. The
  player names keep their preview.
- "Expand all" and "Collapse all" sit beside the list's heading.
- A row opens by itself when the search finds its text only in the detail, so
  a match is never hidden.
- A game that was just saved opens by itself.
- A long history shows 5 games at a time, with "Show 5 more" until every game
  is on screen. "Mark all seen" still covers every game in the list.
- The history has its own Season picker beside the search: the season the page
  shows, the pod's other seasons, or every season. Picking another season
  changes the history alone; the standings keep the page's season.
- A closed row shows a still commander sprite. The sprites move only in the
  opened detail, so a long list does not keep moving.
- When the games are sorted by date, a quiet heading separates the months.

The controls become one row:

```
 [ Search games ..................................... ]  Sort [ Newest first ▾ ]  [ Filters ▾ ]
```

- The search field grows with the space available, up to about 28 rem. The
  "/" key moves to it.
- "Filters" opens Player, Flavor, Seasons, Least turns and Most turns. It opens
  by itself when a filter is on and then reads "Filters · 2". "Clear all"
  moves inside it.
- The heading reads "37 games · Sep–Dec 2026". "Mark all seen" and "Export
  CSV" sit at its right.
- Every choice stays in the page's address, as today.

## 7. Themed controls

The controls keep working the way visitors expect, and take the arcade's look.

- **Dropdowns:** a square field with a 2 px border and a small stepped caret.
  The open list is a square panel on the panel ground. The highlighted choice
  carries a small cursor block in the pod's accent, and the chosen choice has
  the gold frame used elsewhere for a chosen option. Arrow keys, Home, End,
  typing to jump and Escape all work as in any dropdown. A change plays the
  existing quiet tick.
- **Number fields:** square minus and plus buttons beside the field.
- **Tooltips:** a square card with a 2 px border, used for trophy details and
  for explaining a figure. It appears on hover, on keyboard focus and on a
  tap, and never covers what it explains.
- **Section headings:** each heading ends in a 2 px rule that runs to the
  right edge, like the head of a score table.
- **Badges in the game history:** the same tooltip replaces the small hover
  label used today.

The dropdowns on the pod page are the season switch, Player, Flavor, Seasons
and Sort. Today their open lists are drawn by the browser, which is why they
look different from the rest of the page.

## 8. The statistics page

A separate page, `/<pod name>/stats`, for the detailed tables. The demo has its
own at `/demo/stats`.

- Each season: games, game nights, different winners, average turn and average
  bracket.
- Every commander: games, wins and win rate, and who plays it.
- Head to head (changed on 17 December 2026): every player's portrait in one
  row; the visitor chooses two, and the games with both at the table show how
  many each won and how many neither won.
- How long games run and which brackets they are played at, drawn as whole
  cells, and how often each flavor tag comes up.
- Runs of wins, the busiest nights (changed on 17 December 2026: measured by the turns played at all of their tables) and the favorite weekday.
- "Played most with" could move here from the pod page (open decision 2).

## 9. Data and interface changes

The web app and the API share `shared/`, so that changes first.

- **`shared/api.ts`:**
  - A new answer type for the pod record, `PodOverviewResponse`, with the
    counts and the fun statistics.
  - `rarity` in the trophies answer: how many pods have at least five games,
    and how many of them hold each trophy.
  - The bracket on a game, if open decision 1 says yes.
- **`shared/stats.ts`:** a pure function that works out the pod record from
  the roster and every game, with tests. It publishes counts, names and
  numbers only. It names no date of play, so a private pod gives away nothing
  its standings do not already give.
- **The API:**
  - `GET /api/pods/:name/overview`, public, like the statistics.
  - One grouped count for how many pods hold each trophy. The data store
    interface grows one method for it, in both the real and the in-memory
    store.
- **The leaderboard place** comes from the public leaderboard the page can
  already ask for.
- **In the web app:** new components for the pod record, the shelf, the game
  row, the dropdown and the tooltip. The pod page and the demo page use them.
  The demo gets fixed sample values for the pod record and for rarity, marked
  as sample data.
- **The bracket, if it is recorded:**
  - One new column on a game, from 1.0 to 5.0 in tenths, allowed to be empty.
    The whole numbers are the five brackets Wizards of the Coast names; a
    table usually sits between two of them. The migration file comes from
    `bun run db:generate`.
  - An optional "Bracket" slider on the record form that moves in tenths, with
    the five named brackets notched on it and a line that says what the
    position means.
  - A column in the CSV export, and the bracket in a game's detail. The
    statistics page counts a game toward the whole bracket it is nearest.

## 10. States and ranges

- **A new pod, no games:** the pod record shows zeros, and the first-game
  panel with "Record a game" stays where it is.
- **Few games:** cells that need more games say so in plain words instead of
  showing a misleading figure. The win rate needs 10 games and a run of wins
  needs 3.
- **Few pods on the site:** while fewer than five pods have five games, no
  trophy shows how many pods hold it, and the rarest plaque picks the trophy
  with the highest step instead.
- **Many trophies:** the demo's 35 use the icon shelf. A pod may later hold
  more than a hundred, across the full trophy list.
- **A long history:** hundreds of games. Twenty show at a time.
- **A private pod:** the pod record, the standings and the trophies stay
  public. The games and the statistics that name dates stay with the owner and
  the members.
- **Loading and failure:** each band loads on its own and shows the existing
  loading and "Try again" panels. A failed pod record leaves the rest of the
  page untouched.

## 11. Interaction, layout and accessibility

- The page keeps its 1152 px frame. From 1024 px the standings sit beside the
  336 px rail of highlight panels, and the game history spans the full width
  under both.
- A game row is one line from 768 px and two short lines on a phone. The arrow
  button is at least 44 px on a phone.
- The row's arrow is a real button that says whether the row is open. Pressing
  the rest of the row is a shortcut for a mouse or a finger.
- The tooltip is described to screen readers, closes with Escape and never
  covers its trigger.
- With "reduce motion" switched on, lists and tooltips open without sliding,
  and nothing rolls or blinks beyond what already does today.
- Sound follows the existing sound switch.

## 12. Constraints

- The look follows `DESIGN.md`: no rounded corners, shadows, bevels, gradients
  or glows. Red stays on actions only. Text stays at 13 px or above.
- A secret trophy keeps its name and points hidden until it is earned.
- The owner key never appears in a page address or a page body.
- Ports stay in `.env`. Scryfall's rules do not change.
- Watermelon UI was searched for dropdowns, tooltips, statistic blocks and
  expandable rows. None fits the pixel look without being rebuilt, so these
  controls are built in the project with the interface primitives already
  installed.

## 13. Changes to `DESIGN.md` that need the owner's approval

1. The trophy case becomes the trophy room with shelves, two densities and one
   row for locked trophies. The heading could then read "Trophy room".
2. A game in the history becomes a closed row with an opened detail, and the
   history controls become one row with a "Filters" panel.
3. Dropdowns, number fields and tooltips take the themed look.
4. The pod record is a new band, the page order changes with it, and the game
   history spans the full width on a laptop.
5. Section headings end in a rule.
6. Badge sizes become multiples of 16 px.

## 14. Open decisions

1. **The bracket.** A bracket is not recorded anywhere today.
   - Recommended: an optional question on each game, "What bracket was the
     table?", from 1 to 5. Wizards of the Coast renamed the brackets on
     14 December 2026 (Exhibition, Battlecruiser, Clash, High-Power,
     Unlimited), so the app stores the number only and shows the current name.
   - Another choice: a bracket for each deck at the table. It is more exact
     and takes longer to fill in.
   - Not recommended: guessing a bracket from the turn a game ended on. It
     would be a guess shown as a fact.
   - To know: the trophy "Battlecruiser" now shares its name with bracket 2.
2. **"Played most with".** Move it to the statistics page, or keep it on the
   pod page?
3. **The statistics for heavy users.** A separate page (recommended), or a
   section on the pod page that opens when wanted?
4. **The shelf.** The flat pixel shelf described above (recommended), or a
   shelf with texture and depth, which changes the design rule that the screen
   is flat?

## 15. Suggested extras, to confirm

- **Progress toward the next step:** under the shelves, two or three trophies
  close to their next step show a whole-cell bar, for example "The 99 · 50
  games: 43 of 50".
- **A printed row of bulbs** along the top rule of the pod record. The bulbs do
  not blink, because something that moves should show a change.
- **A saved game lights up the pod record.** The "Games" cell flashes once,
  like the winner's row in the standings.
- **A brag line to copy:** "Thursday Night Pod has played 37 games and holds 35
  trophies."
- **A game from a year ago:** one remembered game from the same time a year
  earlier.
- **A soft sound** when a game row opens.

## 16. Build order and checks

1. `shared/` types, the pod record function and its tests.
2. The overview address and the count of pods holding each trophy, with tests.
3. The dropdown, the tooltip and the section headings.
4. The game history.
5. The trophy room.
6. The pod record.
7. The bracket, if it is recorded.
8. The statistics page.
9. `DESIGN.md`, `PRODUCT.md` and the surface brief.

Before the work is called done: `bun run typecheck`, `bun run test` and
`bun run scan`, because the API changes. Then the demo page and a pod with few
trophies are checked at 390, 768 and 1440 px, with the keyboard alone and with
"reduce motion" switched on.
