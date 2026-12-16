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
- Customizing the player's page: the player adds a line, chooses an accent and
  pins a commander.
- Pixel-art commanders with a gentle idle animation, generated from each
  commander's name and colors.
- More interface sounds, using the sound switch from Phase 3.

Ability symbols, such as flying or trample, wait until the flavor tags grow,
which is where they would be used.

## Phase 6: Waiting-room mini-games

- A Magic version of One in a Krillion, with its own trophies.

## Phase 7: Site administration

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
