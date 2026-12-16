# Build plan

The plan for MTGPod, in the order the work is done. Decisions about the product
are in `PRODUCT.md`, the look is in `DESIGN.md`, and the trophies are in
`docs/achievements.md`.

## Phase 1: Real pods and saved games (done)

- Games are saved, and the season page shows real data.
- Pods are created step by step without an account. The creator keeps the
  pod's owner link, which works like a password.
- Commanders are found through Scryfall.
- Seasons follow one fixed calendar, and the season page counts down to the end
  of the season.
- A private pod keeps its game log for its owner, while its statistics stay
  public.
- A save that is retried returns the game that was already saved.

## Phase 2: Joining, privacy and profiles (done)

- A player claims the name the owner typed in, with a personal link and an
  account, so earlier games count toward their player page.
- Sign-in and sign-up with email and password. Nobody needs an account to use
  a pod.
- The owner can attach an account to the pod, so it cannot be lost.
- Roles: owner, recorder and member. Members can see the games of a private
  pod.
- Each game records the turn it ended on.
- A player's page shows their record over every season, and My profile lists
  the pods someone belongs to.

## Phase 3: Trophies (done)

- Trophies are awarded right after a game is saved, and each one plays its own
  award scene and sound on the award screen.
- The first 22 trophies from `docs/achievements.md`.
- The pod's trophies are showcased on the pod page, and each player's trophies
  on the player's page. An earned trophy can be replayed.
- The game history shows the badges of the trophies each game earned.
- The pod leaderboard ranks pods by trophy points, for all time and for the
  current season. A pod's points count only its own trophies.
- The owner can switch trophies off for the pod.
- A pod can have several owners: the owner adds an account by its email in the
  pod settings.
- A gallery of every award, for the developer of the app only. It exists only
  while the app is run in development mode, at `/dev/trophies`, and players
  never see it or reach it.

## Phase 4: The game history (done)

- Searching, filtering and sorting the game history.
- Exporting the pod's data as a CSV file.
- Hovering over or clicking a player shows a preview of their profile, with a
  link to the full player's page.

## Phase 5: Arcade dressing (done)

- Magic icons: real mana symbols wherever colors are shown, and each
  commander's set symbol beside its name.
- Customizing the pod page: the owner chooses an accent color and a background
  pattern.
- Customizing the player's page: the player adds a line and chooses an accent.
- A banner at the top of every player page, and one per pod on My profile: a
  scene chosen from seven drawn places, the player's character chosen from a
  roster of eight, and up to three showcase commanders who stand in the banner
  and lead the commanders list. Until the player chooses, a shadow with a
  question mark stands in as the character, the scene follows the colors of
  the leading commander, and the most-played commanders stand in the banner.
  The earlier pinned commander became the first of the showcase list.
- Pixel-art commanders with a gentle idle animation, generated from each
  commander's name and colors.
- More interface sounds, using the sound switch from Phase 3.

Ability symbols, such as flying or trample, wait until the flavor tags grow,
which is where they would be used.

Still to add in this phase:

- A floating outline pill: a small, always-reachable outline of the sections of
  a long page, such as the pod page, a player's page or the settings, so the
  visitor can jump to a section without scrolling back to the top.

## Phase 6: Player identity and progression

- **Signing up:** the visitor chooses a display name and an IGN, short for
  in-game name, along with email and password. "Display name" replaces "name"
  everywhere an account is described.
- **The IGN:** it is unique to one person. It is the handle that tells players
  apart, and it is used to correlate a player with their seats at the table:
  a roster name can be linked to an account by its IGN, as an alternative to a
  personal link.
- **Experience:** a player's trophy points are their experience.
- **Levels:** experience raises a numeric level, shown beside the player's name
  on the standings, the player's page and the previews.
- **Titles:** every ten levels bring a new title, and the title uses the
  vocabulary of the game. Proposed ladder, to be confirmed:
  - Levels 1 to 9: Precon Pilot
  - Levels 10 to 19: Netdecker
  - Levels 20 to 29: EDHRec Strategist
  - Levels 30 to 39: Theory Crafter
  - Level 40 and up: to be decided
- **Existing accounts:** an account made before the IGN existed is asked to
  choose a display name and an IGN the next time it signs in.

## Phase 7: The main pod screen, turned up

Status: built. The design brief with the details is in `docs/pod-screen-brief.md`.

More of the arcade on the pod's main page, while the page stays easy to read
and to use.

- **The pod record:** a band at the top of the page with numbers from every
  season: games played, trophies, the average bracket, seasons, the most wins
  and the pod's place on the leaderboard, worked out by `computePodOverview` in
  `shared/stats.ts` and served by `GET /api/pods/:slug/overview`.
- **Fun statistics:** who won the most and what share of all wins that is, the
  best win rate, the longest run of wins and the rarest trophy, worked out
  over every season.
- **Rare trophies:** every trophy can show how many pods hold it, and the
  rarest ones are those that the fewest pods hold. Nothing shows a count until
  five pods are ranked.
- **The bracket:** the average bracket the pod plays at. The record form has a
  "Bracket" slider from 1.0 to 5.0 that moves in tenths, since a table rarely
  sits exactly on a whole bracket, and the answer may be left empty. A new
  game starts at the bracket of the newest game that has one. The app stores
  the number only and prints its current name.
- **The trophy room:** the trophy case became shelves. With fewer than 10
  trophies, each one stands on the shelf with its name, its step and its
  points. With 10 or more, only the icons stand on the shelf, and the details
  appear when one is hovered, focused or tapped. A switch overrides the rule and
  this browser remembers it. Trophies that are still locked sit together in one
  quiet row.
- **The game history:** each game is one short line that opens to show who was
  at the table, the story of the game, the notes, its bracket and its trophies.
  On a laptop the list uses the full width of the page. The search, the
  history's own season picker, the sort and a "Filters" button fit on one line,
  the extra filters open only when wanted, five games show at a time behind
  "Show 5 more", and a dated list is separated by month.
- **Themed controls:** the dropdowns, the number fields and the tooltips take
  the arcade look, and keep working the way visitors expect.
- **The season switch and All time:** the Season menu ends with All time, which
  shows the standings, the top commander and the most-paired pair over every
  season together. On it the game history opens on every season and the
  countdown is left out.
- **Most paired:** the pair's games together out of the games of the period,
  such as 13/22, so the figure follows the season on show or All time.
- **A statistics page:** `/p/:slug/stats` (and `/demo/stats`) holds the detailed
  tables: each season, every commander, head-to-head records, "Played most
  with", how long games run, the brackets, the flavor tags, runs of wins, the
  busiest nights and the favorite weekday.

The owner's decisions on the brief's open questions:

- The bracket is recorded for each game, optional, from 1.0 to 5.0 in tenths,
  and a new game starts at the bracket used in the last game that has one.
- The Season menu has an All time choice for the standings and the two figures
  beside them.
- The detailed statistics have their own page, as above.
- "Played most with" moved from the pod page to the statistics page.
- The trophy room uses the flat pixel shelf.
- The suggested extras in section 15 of the brief are not confirmed and are
  left out.
- The changes to `DESIGN.md` listed in section 13 of the brief are approved.
- Decisions of the evening of 16 December 2026, which replace the lines above and parts of `docs/pod-screen-brief.md` and `docs/achievements.md`:
  - Commanders are listed by name. Hovering a name shows Scryfall's picture of the card, and pressing it opens the card's page on Scryfall. The pixel sprites and the set symbols are switched off; only the player banner still draws sprites.
  - Players are ranked by the Wilson score of their win rate. The section is named Leaderboard, and the board of pods is named Pods.
  - A pod's points are its own trophies plus the trophies its players earned in that pod, and the board of pods ranks by that number.
  - The three rarest trophies the pod has earned stand beside its name, followed by a badge for its other trophies that leads to the trophy room.
  - Only earned trophies are shown. There is no "Still to earn" row and there are no trophy switches: every trophy is always on.
  - The trophy room shows icons only, with the pod's points on the left and its trophies on the right.
  - A player's games can no longer be highlighted from the standings. The pod's actions are icons, and "Copy owner link" is named "Invite link", although it is still the owner link and works like a password.
  - A game records which players had a turn 1 Sol Ring. Flavor tags are no longer recorded, and games recorded earlier keep their old tags as they were.

## Phase 8: Waiting-room mini-games

- A Magic version of One in a Krillion, with its own trophies.

## Phase 9: Site administration

- **Site configuration:** settings for the whole site, instead of one pod.
- **Statistics:** how many pods, players, games and accounts the site has, and
  how many people play.
- **Observability and monitoring:** a record of errors and requests, a health
  check, and a way to see whether the site is running well.
- **Other administration tools:** for example finding and opening any pod,
  hiding a pod from the leaderboard, making announcements, and switching
  features on or off for the whole site.

Only a site administrator may use this phase. Who that is has to be decided
before it is built.

## Later

- The remaining trophies from `docs/achievements.md`, including the two that
  are checked when a season ends.
- Comparing pods beyond the leaderboard.
