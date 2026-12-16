# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: the owner and their close friends, a Magic: The Gathering Commander playgroup (the pod). They play games together and want to add flavor and spice to how they remember past games: who played, what happened, and who tends to win.

Secondary, in scope from day one: other pods who want to record their own games the same way and possibly compare with other pods.

Nobody needs an account. One person, the pod's owner, creates the pod and records its games. The other players are only names the owner types in. The owner keeps the pod's owner link, which works like a password: whoever holds it can record games and manage the pod. The button that copies it on the pod's page is called "Invite link". In most pods, one person is enthusiastic enough to record the games.

Accounts are optional and come later. The owner sends a player a personal link, and the player uses it to claim their name with an account. Every game already recorded under that name then counts toward the player's page. The owner can attach an account to the pod, so the pod cannot be lost with its owner link, and can let signed-in members record games.

Anyone can browse a public pod's games and statistics. The pod's owner records and edits games, and may allow members to record as well.

## Product Purpose

MTGPod records a pod's Commander games so the group can remember them and talk about them again later. Each game keeps who played, the commander each player used, how it was won, the date, the turn it ended on, and which players had a turn 1 Sol Ring. From those records the pod gets its win rates, which commander wins the most, games played, and who each person has played with the most, grouped into seasons that change every four months.

Success means the group's past games are easy to look back on and fun to bring up again.

## Positioning

Not decided. No mechanism or claim has been chosen that sets MTGPod apart from other game trackers.

## Operating Context

- A game is recorded after it is played, by the pod's owner filling in a manual form.
- A pod is created without an account. Whoever holds the pod's owner link can record games, add players and change the pod.
- Players on a pod's roster are names only. They need no account.
- A player can claim a name with a personal link from the owner and an account. One account can hold one name in each pod.
- The owner can give a signed-in member a role. An owner can record games and manage the pod. A recorder can record, edit and delete games and add players. A member can see the games of a private pod. A pod can have several owners: the owner adds an account by the email it signed up with.
- A public pod's games are open to everyone who has the pod link.
- A private pod keeps its game log for its owner and members. Its standings, top commanders and pairings stay public, with player names.
- Games belong to seasons. A season lasts four months on a fixed calendar that is the same for every pod: January to April, May to August, and September to December.
- Commanders are looked up by name, and their data and images come from Scryfall.
- Mana symbols are shown with the Mana font by Andrew Gioia.
- The owner chooses the accent color and the background pattern of the pod's page. A player may add a line for their page and choose an accent.
- Every player page opens with a banner: a scene, the player's character and up to three showcase commanders. The player chooses the scene from seven drawn places, the character from a roster of eight, and the commanders, who then lead the commanders list on the page. Until the player chooses, a shadow with a question mark stands in as the character, the scene follows the colors of the leading commander, and the most-played commanders stand in the banner. My profile shows the banner of the name claimed in each pod.
- Commanders are listed by name with their mana symbols. Hovering a name shows Scryfall's picture of the card, and clicking the name opens the card's page on Scryfall in a new tab.
- Several pods use the same app, and each pod keeps its own games.

## Capabilities and Constraints

Confirmed for each game record:

- Who played
- The commander each player used
- How the game was won
- A one-sidedness score for the win
- The date of play
- The turn the game ended on
- The bracket the table played at, from 1.0 to 5.0 in tenths, because a table rarely sits exactly on a whole bracket; the whole numbers 1 to 5 are the brackets Wizards of the Coast names. It is optional. Only the number is kept, because the bracket names belong to Wizards of the Coast and can change; the app shows the current name beside it. A new game starts at the bracket of the newest game that has one, over every season, so a pod that plays at the same bracket does not set it each time; it can be moved or cleared before saving.
- Which players had a turn 1 Sol Ring.

Confirmed statistics:

- Win rates, and a ranking by the Wilson score of the win rate: a careful estimate that gives a short record less credit, so a strong start cannot outrank a longer one. The section is called Leaderboard, and a hint beside "Rank" explains the ranking
- Which commander wins the most
- Games played
- The most-paired pair on the pod's page, as their games together out of the games of the period, such as 13/22
- An All time choice at the end of the Season menu on a pod's page, which shows the standings, the top commander and the most-paired pair over every season together
- The person each player has played with the most, now on the statistics page
- Each player's own record over every season: games, wins, commanders and tablemates
- The pod's record over every season: games and game nights, trophies and pod points, the average bracket, how many seasons and since when, the player with the most wins and their share of all wins, the pod's place among pods, the best win rate, the longest run of wins and the three rarest trophies, which also stand beside the pod's name.
- How many ranked pods hold each trophy, shown only once at least five pods are ranked
- A detailed statistics page at `/p/<slug>/stats`, with the demo's own at `/demo/stats`: each season, every commander, head-to-head pairs, how long games run, the brackets played, how many turn 1 Sol Rings each player had, runs of wins, the busiest nights, the favorite weekday and who each player has played most with

Confirmed ways to read the games:

- The game history is a list of one-line rows; a row opens to show everyone at the table with their commanders, who had a turn 1 Sol Ring, how the game was won, its bracket, the notes and its trophies. Five games show at a time, and a dated list is separated by month. A row opens by itself when the search finds its text only in the detail, or when the game was just saved.
- The game history can be searched by text, filtered by player, turn count and season, and sorted. The search, sort and a Filters button take one row; the other filters open in a panel. The choices stay in the page's address.
- Whoever may record games in a pod can export all of its games as a CSV file, with the bracket in its column.
- Hovering over, focusing or clicking a player's name shows a preview of the player, with a link to their full page.
- Dropdowns, number fields and tooltips take the arcade look while keeping the keyboard behavior visitors expect.

Confirmed rules:

- Multiple pods from day one, and pods can be compared with each other.
- Games are entered by hand in a form after play.
- The pod's owner records and edits games, and may allow members to record.
- Seasons change every four months.
- The one-sidedness score runs from 1 (a close game) to 5 (a total blowout). It is optional, and the owner assigns it.
- The turn a game ended on is required. Games recorded before it was asked show that it is missing until they are edited.
- A game records which players had a turn 1 Sol Ring. Games recorded earlier carry two old tags, "Turn 1 Sol Ring" and "One-sided win", which stay readable.
- Two-player games count as real records.

Confirmed trophies:

- The first 22 trophies from `docs/achievements.md` are awarded by the API right after a game is saved or edited. Each one plays its own award scene, badge and sound.
- The pod's trophies are shown in the trophy room on the pod page, one shelf for the pod and one for each player, and each player's trophies on the player's page. The game history shows the trophies each game earned.
- The trophy room shows icons only, with the pod's points on the left and the pod's trophies on the right. Only earned trophies are shown; there is no list of trophies still to earn.
- The Pods page ranks pods with at least five recorded games by trophy points, for all time and for the current season. - A pod's points are its own trophies plus the trophies its players earned in that pod; a player's trophies from their other pods never count.
- Every trophy is always on for every pod. A badge is kept forever, while its points follow the games that still exist.
- A pod that already had games when trophies arrived gets everything those games earned, marked as coming from the archive.

Decided, not built yet:

- The remaining trophies from `docs/achievements.md`, and a gallery where anyone can preview every award.
- While waiting to play, pod members can play mini-games, starting with a Magic version of One in a Krillion.

Undecided:

- Positioning
- Whether any other memorable moment should be recorded per player, as the turn 1 Sol Ring is.

Project constraints from the repository:

- The app runs in the browser, with an API server and a Postgres database. The tables are described with Drizzle in `server/schema.ts`.
- Accounts use Better Auth with email and password.
- Card data and images come from Scryfall, whose rules must be followed: name the app in requests, keep to the rate limits, and show card images unaltered. The pixel-art creatures are original and are not made from card images.

## Brand Commitments

- Working name: MTGPod, taken from the repository folder name.
- No logo exists yet. The colors, type and voice are defined in `DESIGN.md`: the look is an arcade high-score screen, called "The High-Score Cabinet".

## Evidence on Hand

The repository holds no real game records. A made-up pod, "Thursday Night Pod", stands in as sample data. Its sample games mark the players who had a turn 1 Sol Ring.

## Product Principles

1. Memory comes first. A game record exists to make a past game fun to remember, not only to count wins, so details such as who had a turn 1 Sol Ring are part of the record.
2. Entry stays manual. A game is recorded by hand in a form after play.
3. Open to view, owned by the pod. Anyone can browse a public pod's games, and only the pod's owner and its recorders change them.
4. Every pod is equal. Any pod can record its games and be compared with others.
5. Seasons set the rhythm. Records and stats are grouped into four-month seasons that are the same for every pod.
6. Nobody has to sign up. A pod belongs to whoever holds its owner link, and players are only names until they choose to claim one.
