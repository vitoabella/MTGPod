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
- A gallery of every award, at `/dev/trophies`. It was for the developer of
  the app only, while it is run in development mode. Since Phase 9, on 19
  December 2026, it also opens to a site administrator on the live site,
  from the Admin page; players still never reach it.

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
- A banner with a scene, a character and showcase commanders for each
  player. This was replaced by the pod banner and the account's character
  (see "One profile and the pod banner" below).
- Pixel-art commanders with a gentle idle animation, generated from each
  commander's name and colors. These were later switched off everywhere and
  then removed, when commanders came to be shown by name.
- More interface sounds, using the sound switch from Phase 3.

Ability symbols, such as flying or trample, wait until the flavor tags grow,
which is where they would be used.

Added on the evening of 16 December 2026:

- The floating outline pill: a small, always-reachable outline of the sections of
  a long page, such as the pod page, a player's page or the settings, so the
  visitor can jump to a section without scrolling back to the top.

## Phase 6: Player identity and progression

Status: built on 16 and 17 December 2026.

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
- **Pace and scope:** 100 points of experience make one level. A person's experience
  is the trophy points of every name they have claimed, in every pod, so the level is
  one per person across all of their pods. A name that nobody has claimed shows no level.
- **Changed on 17 December 2026:** the IGN was replaced by a display name and a hashtag
  name, which together form the account's ID, such as Vito#the_Powerful. On the player card it
  reads "Vito, the Powerful". Display names may repeat; the ID is unique ignoring case.
- **Changed on 17 December 2026, later that night:** signing up asks for a username, typed on one
  line as the display name, a # and the hashtag name, with no label of its own on the hashtag name,
  and for the password a second time. Signing in offers Google, as a preview until Google is
  connected: the last name becomes the display name, and the first name followed by a random
  number becomes the hashtag name.
- **Changed on 17 December 2026, later again:** a hashtag name may be typed with spaces. Each
  space is kept as an underscore, so `Vito#the_Powerful` is what is stored and `Vito#the Powerful` is
  what is shown, on the player card, in the editor, in the pod settings and in the field that links a
  name by account ID. The sentence that explained the two names under the username line is gone.
- **Changed on 18 December 2026:** the avatar's menu has Settings, a page at `/me/settings`. It says who may open
  the account's public profile (everyone, the default, or the players in the account's pods), whether the profile
  lists the account's pods, and who may see the extended stats, which are the record in each pod and the
  win rate (everyone, the players in the account's pods, or only the account). The figures on the player
  card are always shown. The page also changes the password, signing out every other device as it does,
  signs out of every device, and holds the place for linking a Google account, which is not connected
  yet. Creating an account, which had failed since the hashtag name was added, works again.
- **Changed on 20 December 2026:** Google sign-in is connected when both
  `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set, and stays the preview
  until then. A new account made through Google takes the last name as its
  display name and the first name followed by a random three-digit number as its
  hashtag name, drawn again while an account already holds the ID. Continue with
  Google starts Google's real sign-in and returns to the safe page the visitor
  came from; a failure or cancellation returns to the sign-in screen with a
  message. Settings can link a Google account once Google is connected and says
  whether one is linked already.
- **Titles:** every ten levels bring a new title, and the title uses the
  vocabulary of the game. The ladder was confirmed by the owner on 16 December 2026:
  - Levels 1 to 9: Precon Pilot
  - Levels 10 to 19: Netdecker
  - Levels 20 to 29: EDHRec Gamer
  - Levels 30 to 39: Scryfall Doomscroller
  - Level 40 and up: not decided yet. These levels keep the last title until more are decided.
- **Existing accounts:** an account made before the IGN existed is asked to
  choose a display name and an IGN the next time it signs in.

## Phase 7: The main pod screen, turned up

Status: built. The design brief with the details is in `docs/pod-screen-brief.md`.

More of the arcade on the pod's main page, while the page stays easy to read
and to use.

- **The pod record:** a band at the top of the page with numbers from every
  season: games played, trophies, the average bracket, seasons, the most wins
  and the pod's place on the leaderboard, worked out by `computePodOverview` in
  `shared/stats.ts` and served by `GET /api/pods/:name/overview`.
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
- **A statistics page:** `/<pod name>/stats` (and `/demo/stats`) holds the detailed
  tables: each season, every commander, head to head for any two chosen players, "Played most
  with", how long games run, the brackets, the flavor tags, runs of wins, the
  busiest nights, measured by the turns played at all of their tables, and the favorite weekday.

The owner's decisions on the brief's open questions:

- The bracket is recorded for each game, from 1.0 to 5.0 in tenths, as the
  one-sidedness score is; both are asked of every game, and a new game starts
  at the bracket used in the last game that has one.
- Each roster name may keep decks (a commander and an optional nickname, so
  two builds of one commander can be told apart); recording a game picks from
  the player's decks, and searches Scryfall when the player has none.
- The Season menu has an All time choice for the standings and the two figures
  beside them.
- The detailed statistics have their own page, as above.
- "Played most with" moved from the pod page to the statistics page.
- The trophy room uses the flat pixel shelf.
- The suggested extras in section 15 of the brief are not confirmed and are
  left out.
- The changes to `DESIGN.md` listed in section 13 of the brief are approved.
- Decisions of the evening of 16 December 2026, which replace the lines above and parts of `docs/pod-screen-brief.md` and `docs/achievements.md`:
  - Commanders are listed by name. Hovering a name shows Scryfall's picture of the card, and pressing it opens the card's page on Scryfall. The pixel sprites and the set symbols are switched off; only the player banner still draws sprites. (The sprites were later removed from the banner too; see "One profile and the pod banner".)
  - Players are ranked by the Wilson score of their win rate. The section is named Leaderboard, and the board of pods is named Pods.
  - Commanders are ranked by the Wilson score of their win rate in the same way wherever they are ranked: on the Statistics page, the pod page's Top commanders, the player page and My statistics.
  - A pod's points are its own trophies plus the trophies its players earned in that pod, and the board of pods ranks by that number.
  - The three rarest trophies the pod has earned stand beside its name, followed by a badge for its other trophies that leads to the trophy room.
  - Only earned trophies are shown. There is no "Still to earn" row and there are no trophy switches: every trophy is always on.
  - The trophy room shows icons only, with the pod's points on the left and its trophies on the right.
  - A player's games can no longer be highlighted from the standings. The pod's actions are icons, and "Copy owner link" is named "Invite link", although it is still the owner link and works like a password.
  - A game records which players had a turn 1 Sol Ring. Flavor tags are no longer recorded, and games recorded earlier keep their old tags as they were.

## Phase 8: Waiting-room mini-games

Status: postponed by the owner on 16 December 2026.

- A Magic version of One in a Krillion, with its own trophies.

## One profile and the pod banner

Status: built.

My profile is the only profile page, and every pod has one banner.

- **The account's character:** an account builds its own character on
  My profile, as its player card, and only the account can change it. It is
  stored on the account, not on a roster name, and it stands for the account
  in the banner of every pod the account has a name in. Until 17 December
  2026 an account chose one of a roster of eight characters instead.
- **The pod banner:** the scene a pod is set in, with every name on its roster
  standing side by side. A claimed name stands as its account's character; an
  unclaimed name, or one whose account has chosen no character, stands as a
  shadow with a question mark. Any member of the pod, or the owner key, may
  change the scene from the pod page, and a pod starts in Blind Eternities.
  Commanders are no longer drawn in the banner.
- **The cover:** the banner is the pod page's cover, spanning the full width
  at the top of the page under the top bar. It also opens each of the pod's
  player pages and stands above each pod on My profile.
- **My profile:** the card tool, where the account builds its character;
  one row per pod with that pod's banner, the
  account's place in the pod and the name it claimed there; and the account's
  record over every pod together and in each pod.
- **Lines and accents:** the line and accent of a claimed name were changed
  from that pod's row on My profile. At the owner's request the Edit name
  form was taken off that page on 20 December 2026, so a claimed name keeps
  the line and accent it has. The player page is read-only for everyone.
- **Removed:** the showcase commanders, the per-player banner settings and
  the commander sprite generator.

The character creation tool that was still to add here was built on 17 December
2026, as the player card: an account assembles a character from a body, a hair
style and a skin, and chooses the art it stands in, the mana colors of the card's
cost and a line of flavor text. The rules of the card are in `PRODUCT.md`.

## The pod screen as cards, with the pod's own pixel art

Status: built. Decided by the owner on 17 December 2026.

The pod's main page shows less text and more pictures, takes Magic's borders
and frames as its own, and draws all of its pixel art by one set of rules.

- **Cards:** every board of the pod page is framed like a Magic card, drawn in
  cells: an ink outline, a lit and a shaded step, the pod's accent, and the
  section's name in a bar across the top with a one-color emblem at its right.
- **Top commanders:** the three commanders with the most wins (this season, or
  every season on All time) stand on a podium. Each is its card's art, as
  Scryfall crops it without frame or text, in a pixel frame that follows the
  commander's colors. The wins and the portraits of the players who won with
  it stand under the art. The art opens the commander's card on hover and
  Scryfall on press.
- **The art address:** a commander keeps the address of Scryfall's art crop
  (`artUrl`, the `art_url` column) beside the whole card's picture. A card
  cached before the art was kept is fetched again the next time it is shown.
- **Most paired:** the two players' characters stand side by side in a corner
  of the pod's own scene, facing each other, with their games together beside
  them.
- **Portraits:** every player's name on the pod page stands beside a 16 by 16
  portrait of their character: the standings, the game history, the pod record,
  the top commanders and the preview. A name nobody has claimed shows a
  silhouette with a question mark.
- **Glyphs:** the pod record's cells, the plaques and the game rows are opened
  by 12 by 12 pixel glyphs. A trophy's own motif is used where it is the
  natural picture.
- **One palette:** all pixel art, the banner scenes included, draws from the
  Cabinet 64 in `src/lib/pixel/palette.ts`. A test fails on any other color.
- **One pixel:** badges, portraits, glyphs and frames are shown at 2 CSS px a
  cell; the pod's own trophies on their shelf at 4; the banner and the
  most-paired stage at a whole number of pixels a cell, never a fraction. The
  banner picks the whole-pixel size that comes closest to its shape.
- **The developer's pixel sheet:** `/dev/pixels`, left out of production
  builds, shows the palette and every portrait, character, glyph, frame and
  scene at the size it ships at.

Left as they were, for the owner to decide:

- Whether the player page, the statistics page and My profile take the card
  frame and the name bars too. They keep the plain board and the ruled
  heading for now.
- Whether the three keys of the owner strip keep the Icons8 pictures or are
  drawn in the app's own hand.
- Whether a win count belongs under a top commander's art. It stands there
  now, and never on the art.

## Phase 9: Site administration

Status: built, on 19 December 2026. The owner's decisions and the ten steps
are recorded below.

The site's administration stands apart from any one pod and is open to the
site's administrators only. The owner's decisions of 19 December 2026:

- **The administrator:** an account is an administrator because the app's own
  table of administrators says so (`site_admins`). The account rows still
  belong to the sign-in service, which is never written to. The first
  administrator is appointed from the command line, with
  `bun run admin:grant <email>`, because nobody is on the site yet to appoint
  them. The others are appointed on the Admin page. An administrator is removed
  with `bun run admin:revoke <email>` or on the page, but never by themselves.
- **What pods and accounts choose from:** the administrator switches off what
  already exists, and nothing new is drawn or defined on the site. A pod or an
  account keeps a choice that is switched off; the choice only leaves the
  pickers, so nobody can choose it anew.
- **Seasons:** they keep the fixed calendar. The administrator gives a season
  a number and a look, one color scheme and one scene, which dresses the front
  door and the Pods board while that season runs.
- **Animations:** the administrator changes none of them. The three galleries
  that opened in development only also open to the administrator on the live
  site.
- **The record of errors and requests:** it is held in memory, so it covers the
  time since the server last started. Errors are also printed to the server's
  own log.
- **Fonts:** the administrator may upload a font for either of the app's two
  text fonts. The two icon fonts, Mana and Keyrune, are never replaced.
- **Icons:** the administrator sees every icon the app uses and may upload a
  picture to take an icon's place. The trophy motifs, the Mana and Keyrune
  symbols and the Google mark stay as they are.
- **Announcements:** a strip under the top bar on every page, which a visitor
  can close.

The steps, in the order they are built:

1. **The administrator (built):** the table, the commands `admin:grant`,
   `admin:revoke` and `admin:list`, a check in front of every administration
   route, and the Admin page at `/admin`. "Admin" stands in the avatar's menu
   for an administrator and for nobody else. A visitor who is not signed in is
   asked to sign in; an account that is not an administrator is told that the
   page is for the administrators and sees nothing of it. The page's first
   section lists the administrators, adds one by the email the account signed
   up with, and removes one.
2. **Statistics (built):** the Overview of the Admin page counts pods (and
   how many stand on the board and how many are private), the names on every
   roster, people (the names joined by the account behind them, so a person
   with a name in three pods counts once), accounts and games, and the games
   and people of the last 30 days.
3. **The record (built):** every request to the API is noted in memory once
   it is answered, with its method, its path, its status, the time and how
   long it took. Its headers, its query string and its body are never read,
   so no owner key or email can be caught in the record. The latest thousand
   requests and the latest two hundred errors are kept. An error that no
   route catches is answered with the API's usual error shape and the code
   `server_error`, kept in the record with its message, and printed to the
   server's own log. Under the figures, "Running well" shows how long the
   server has been up, the facts of the health check (the server, the
   database and the model), the last hour's requests by outcome, the average
   answer, the five slowest requests and the latest errors.
4. **Pods (built):** the Pods section of the Admin page lists every pod,
   newest first, and finds one by a piece of its name or its address. Each
   row shows what the pod is and what it holds, opens the pod's page, and
   hides the pod from the board or lets it back. A hidden pod (the column
   `hidden_from_leaderboard` of the pods table) is left out of the Pods board
   in either scope and out of how many pods hold each trophy. Its own page,
   its games and its trophies are untouched. Hiding is the only power the
   administrator has over a pod: a private pod stays private, and its games
   and its settings stay with its owners. The pod's owners are told why it is
   not on the board: the strip above the board says the pod is hidden by the
   site's administrator, and the pod's settings say the same to an owner.
5. **Announcements (built):** the Announcement section of the Admin page
   holds one paragraph of at most 280 characters. It is shown as a strip
   under the top bar of every page except the demo, which asks nothing of
   the API. A visitor can close it; the browser remembers the id of the
   announcement it closed, and every new announcement gets a new id, so it
   is shown again. The announcement is the first column of the
   `site_settings` table, the one row that holds what the whole site shares,
   and every page reads it once through `GET /api/site`.
6. **The choices pods and accounts make (built):** the Choices section of
   the Admin page has a switch for every color scheme, background, place,
   body, hair style and skin, and for each of the 22 built trophies. The
   choice every pod or card starts with (Gold, Grid, Blind Eternities, and
   the Sturdy body, Short hair and Light skin of the default card) has no
   switch that can be turned off. The switched-off choices are kept as one
   JSON column of the `site_settings` table, and `GET /api/site` hands every
   page what is offered.
   - The pickers show only what is offered, and still show the one choice a
     pod or an account already has, so it can be seen. The randomizer of a
     card lands only on what is offered.
   - The API refuses a save that would choose a switched-off choice anew,
     with "This color scheme is no longer offered. Choose another." A save
     that keeps such a choice, or changes something else, goes through.
   - A switched-off trophy is not awarded. The trophies already earned stay
     on the shelves and keep their points.
   - The rules are in `shared/site.ts`, so the API and the web app agree.
7. **Fonts (built):** the Fonts section of the Admin page has a place for
   each of the app's two text fonts, the display font and the body font.
   - **Accepted files:** `.woff2`, `.woff`, `.ttf` and `.otf`, of at most
     2 MB. What a file is, is read from its first bytes, never from its name
     or from what the request says, on the page before it is sent and again
     on the server.
   - **Storage:** the file's bytes are kept in the `site_fonts` table and
     served by the API. Each upload gives the font a new id, and the file's
     address carries it, so a browser may keep the file for a year without
     ever holding an old one in place of a new one.
   - **Every page:** what the site shares now names the fonts in use. A page
     gives each uploaded font a family name in one style element, and sets
     its font variable to that name first, then the app's own font, then the
     system's. A character the uploaded font lacks is drawn in the app's own
     font, and a file that fails to load changes nothing.
   - **Bold:** a font is declared at its normal weight only, so a font with
     no bold of its own gets a synthetic one for the labels.
   - **Preview:** before a font is saved, the page shows a title, a score, a
     line of text and a label in it.
   - **Undo:** "Use the app's own font again" removes the upload.
   - The two icon fonts, Mana and Keyrune, are never replaced.
8. **Icons (built):** the Icons section of the Admin page lists every icon
   the app uses and where it stands.
   - **Pictures:** the three keys of the owner strip (Pod settings, Invite
     link and Add player) and the two of the sound key (on and off) may each
     be replaced by an uploaded PNG of at most 64 by 64 pixels and 64 KB,
     shown without smoothing at the size the app's own picture is shown at.
     The file's bytes are kept in the `site_pictures` table.
   - **Pixel icons:** the app's ten glyphs and the eight symbols of a
     player's card may each be replaced by an uploaded 12 by 12 PNG, one
     pixel for each cell, whose pixels are colors of the Cabinet 64 or fully
     empty. The page turns the picture into a grid of palette names, and the
     API checks every cell again. A card's symbol is one color only, as the
     app's own are. The grid is kept in the `site_pixel_icons` table and
     drawn by the code that draws the app's own glyphs, in its own colors or
     stamped in one ink where the app stamps a glyph.
   - **Never replaced:** the 22 trophy motifs, the Mana and Keyrune symbols
     and the Google mark are listed for viewing only.
9. **Seasons (built):** seasons keep the fixed calendar. In the Seasons
   section of the Admin page the administrator gives a season a number and a
   look, one color scheme and one scene. The page offers the two seasons
   before the one running now, that one, the two after it, and any other
   season that is already set up; it suggests the next free number. A number
   belongs to one season, and the table itself refuses a second season with
   the same number. The setups are the rows of the `site_seasons` table.
   - **Numbers:** a season that has one is named by it in the season
     switchers of a pod's page ("Season 3 · Sep–Dec 2026"), in the countdown
     ("Season 3 ends in"), on the front door and on the Pods board. A season
     with no number keeps its calendar name.
   - **The look:** while a season with a look is running, the front door and
     the Pods board show its scene as a strip under the top bar, drawn at a
     whole number of pixels a cell, and take its color scheme in the accents
     that frame the board's choices. A season that is not set up leaves both
     pages as they were. Pod pages and account pages are not dressed by it.
   - **Unclaimed cards:** a card for a name nobody has claimed shows the
     number of the season the name first played in on its set symbol. A name
     with no game, or one whose first season has no number, shows the first
     season, as before. The API now tells each name the date of its first
     game in its pod.
10. **Viewing (built):** the three galleries (every trophy and its award at
    `/dev/trophies`, every piece of pixel art at `/dev/pixels`, and the
    tiered board with its three climbs at `/dev/board`) are open to the
    administrator on the live site, from the Viewing section of the Admin
    page. The API decides who is an administrator there too. While the app
    runs in development mode they stay open to the developer, as before.
    Each gallery is still loaded only when its address is opened. This
    replaces the line in Phase 3 that said the trophy gallery exists only in
    development mode.

Still left for the owner to decide, or as a later project:

- Adding new choices on the site, such as a color scheme or a scene the
  administrator draws in the browser.
- Changing when a season starts or ends.
- Switching animations on or off.
- Keeping the record of requests and errors in the database.
- A chosen set symbol for each account, in place of the rolled one.

## The invite link and claims from the leaderboard

Status: built on 20 December 2026. The owner's decisions of that day are
recorded here, and they replace what `docs/plan.md` says above about the
create flow's link step and what `PRODUCT.md` said about the owner link
being the pod's only link.

- **Two keys, one pod.** A pod made from now on has two links. The owner
  link is the creator's own and works as before: whoever holds it owns the
  pod. The invite link is the one link the creator sends to the people they
  play with: whoever opens it can record games, add players and claim a
  roster name with an account, and nothing more. It never changes the pod's
  settings, its members or its invite link, and it never attaches an owner.
  The API tells the two keys apart by their hashes (`invite_key_hash` on the
  `pods` table), and both travel in the same header.
- **The create flow.** The pod's name is asked for in two boxes on one line,
  the pod's name and a short pod ID with a `#` between them, with the
  placeholders True Magic International and TMI. The tagline's placeholder
  is "We're actually low bracket three". No commander is chosen while the
  pod is made; the usual commander is set later in the pod's settings. Each
  roster name has Claim and Remove: Claim marks the name as the creator's
  own and then reads Me, and one name at most may be theirs (a partial
  unique index on the `players` table keeps it to one). The last step shows
  the invite link alone, to copy and send on; the confirmation checkbox, the
  warning paragraphs and the Back trap are gone, because both keys are kept
  by the browser as soon as the pod is made and the invite link can be
  copied again from the pod's settings. The rule sentences and the address
  that used to stand under the name field are gone from the page: a rule is
  named only when it is broken, a name that is free prints a Free tag, and
  the `#` between the boxes opens the address the two halves make.
- **Claiming from the leaderboard.** Whoever opens the invite link sees the
  pod's page with a Claim button beside each roster name that is still open.
  The creator's own name carries a Creator tag instead and is offered only
  to the creator. Pressing Claim without an account leads to Create an
  account and comes straight back to the claim being made; with an account
  the name is linked at once and carries a You tag for its account. A personal
  link remains in the pod's settings as the other way to claim a name: its
  Invite button makes the link and copies it at once, and the link works once
  and for five minutes. Linking a name by an account's ID is not offered.
- **Pods made before this change** have no invite link: their owner link is
  still their only link. Their owner can make an invite link from the
  pod's settings, which also replaces a lost one and stops the old link at
  once.

## Deleting a pod, and the smaller changes of 20 December 2026

Status: built on 20 December 2026.

- **Delete pod:** a section of the pod settings under Access, open to an
  owner only. Delete this pod asks for confirmation, and then archives the
  pod and marks it pending deletion.
- **Pending deletion:** the pod stays open to everyone who could open it. A
  notice on its page and on its settings says which owner asked and on what
  day, and when the pod will be deleted. Nothing in the pod can be changed:
  games cannot be recorded, names cannot be claimed and no setting can be
  saved. Any owner can cancel, from the notice on the pod's page or from the
  Delete pod section, and the pod is then as it was.
- **Deleted after 60 days:** the day is worked out from the moment the owner
  asked, each time the pod is read, so no job has to run for it. From that
  moment the pod's page and its settings say that it was deleted, its two
  keys stop working and nobody owns it. Nothing is removed: its games, its
  trophies and its figures stay on the server and on The Best Pods.
- **Changed on 21 December 2026, deleted at once:** when the owner who asks
  is the only one in the pod, it is deleted as they ask instead of being
  archived for 60 days, since there is nobody else to tell. An account counts
  as being in the pod once it has claimed a name or been given a role; a name
  nobody has claimed is the creator's own entry and does not count. The
  moment the pod is due to be deleted is now kept with the request, and a
  request made before that still ends 60 days after it was made. The Delete
  pod section and its confirmation say beforehand which of the two will
  happen.
- **Personal links** work once and for five minutes. Invite, beside a name
  nobody has claimed, makes the link and copies it in one press. Linking a
  name by an account's ID is not offered.
- **My pods** on My profile no longer explains each role under a pod, and
  its Edit name action is gone. The top bar's list of the account's pods is
  asked for again after a pod is made or a name is claimed.
- **The character editor** explains its parts no longer in lines under them,
  and its status line speaks only while the card is being saved or has
  unsaved changes.
- **The player card** explains its level and its stats: hovering, focusing
  or tapping the mana cost or the two numbers at the corner opens a card
  that says what they mean.
- **The creator is an owner:** whoever claims the name marked as the pod
  creator's own is joined to the pod as an owner, where before they were
  joined as a member. A migration gives that role to every creator who had
  already claimed their name.
- **The pod page:** a pencil key at the cover's top right corner changes the
  scene, where a Change scene button stood under the cover. The pod's keys
  (Pod settings, Invite link, Add player) stand in the bar after the season
  switch, and the box that said "You own this pod." is gone, as is the word
  Season beside the switch.
- **The pod name field** keeps a space as it is typed, so a name of several
  words can be typed word by word; each space is still kept as an
  underscore.

## Later

- The fix for the double award of Boogeyman and Archenemy on a four-player
  pod's first full-table win. The owner decided on 16 December 2026 that it will
  be fixed in a separate project.

- The remaining trophies from `docs/achievements.md`, including the two that
  are checked when a season ends.
- Comparing pods beyond the leaderboard.
