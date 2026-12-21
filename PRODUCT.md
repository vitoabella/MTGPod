# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: the owner and their close friends, a Magic: The Gathering Commander playgroup (the pod). They play games together and want to add flavor and spice to how they remember past games: who played, what happened, and who tends to win.

Secondary, in scope from day one: other pods who want to record their own games the same way and possibly compare with other pods.

Nobody needs an account. One person, the pod's creator, creates the pod and sends its one invite link to the people they play with. Everyone who opens that link can record games; the link never lets them change the pod. The creator keeps a second link of their own, the owner link, which works like a password: whoever holds it owns the pod and can change its settings and members. Both links are kept by the browser that made the pod, and both can be copied again from the pod's settings. In most pods, one person is enthusiastic enough to record the games.

Accounts are optional and come later. The other players are only names the creator types in, and the creator may claim one of them as their own while making the pod. A player who wants their name to be theirs opens the invite link, presses Claim beside the name on the leaderboard, and makes an account; the name is then linked to that account, and every game already recorded under it counts toward the player's page. A player who already has an account signs in instead. The owner can also send a player a personal link for the same claim, which works once and for five minutes, attach an account to the pod so it cannot be lost with its owner link, and let signed-in members record games.

Creating an account asks for a username, an email, a password and the password again. The username is a display name and a hashtag name on one line, either side of a #. The two names together are the account's ID: the display name, a # and the hashtag name, for example Vito#the_Powerful. Display names may repeat, so two players can both be called Vito; the ID is unique, ignoring case. A hashtag name has 1 to 20 characters: letters, digits, a hyphen or a space. A space is kept as an underscore, so the app keeps Vito#the_Powerful and shows Vito#the Powerful. On the player card the ID reads as a title, "Vito, the Powerful". Linking a roster name to an account by that ID is not offered yet. An account made before these names existed chooses them the next time it signs in, once; an account that already had an IGN keeps it as its hashtag name.

Signing in offers Google as well. When the site has Google's credentials, Continue with Google signs in through Google and creates a new account by the same naming rule: the last name becomes the display name, and the first name followed by a random number of three digits becomes the hashtag name, drawn again while an account already has that ID. While the credentials are absent, it works as a preview: the visitor types the name a Google account would give, and sees the profile that account would have, with nothing saved; the last name becomes the display name, the first name followed by a random number of three digits becomes the hashtag name, and the card's character is chosen at random.

Anyone can browse a public pod's games and statistics. The pod's owner records and edits games, and may allow members to record as well.

## Product Purpose

MTGPod records a pod's Commander games so the group can remember them and talk about them again later. Each game keeps who played, the commander each player used, how it was won, the date, the turn it ended on, and which players had a turn 1 Sol Ring. From those records the pod gets its win rates, which commander wins the most, games played, and who each person has played with the most, grouped into seasons that change every four months.

Success means the group's past games are easy to look back on and fun to bring up again.

## Positioning

Not decided. No mechanism or claim has been chosen that sets MTGPod apart from other game trackers.

## Operating Context

- A game is recorded after it is played, by the pod's creator or by anyone they invited, filling in a manual form.
- A pod is created without an account. Its creator holds the owner link, which owns the pod: whoever holds it can record games, add players and change the pod. The creator sends the pod's invite link to the people they play with; whoever opens it can record games and add players, and nothing more.
- Players on a pod's roster are names only. They need no account. The creator may mark one name as their own while making the pod; that name is kept for the creator and is claimed by nobody else.
- A player claims an open name from the invite link with an account, by pressing Claim beside the name on the leaderboard, or with a personal link from the owner. One account can hold one name in each pod.
- An owner can ask to delete a pod from its settings. When anyone else is in the pod, it is archived at once and stays open to its members and owners, who are told which owner asked; any owner can cancel. Sixty days later the pod is deleted. When the owner is the only one in the pod, it is deleted as they ask, with nothing to wait for. Either way, its games, its trophies and its figures stay on the server and on The Best Pods.
- The owner can give a signed-in member a role. An owner can record games and manage the pod. A recorder can record, edit and delete games and add players. A member can see the games of a private pod. A pod can have several owners: the owner adds an account by the email it signed up with.
- A public pod's games are open to everyone who has the pod link.
- A private pod keeps its game log for its owner and members. Its standings, top commanders and pairings stay public, with player names.
- Games belong to seasons. Seasons are fixed on a calendar that is the same for every pod, and each has its number. Season 0 is the whole of 2026, the history kept before the site's first season. Season 1 begins on 1 January 2027, and from there each season lasts four months: January to April, May to August, and September to December. Trophies and the points they count for are earned from Season 1 on: Season 0 keeps its games and earns nothing from them. A season turns over at midnight GMT+00, at the same moment for every pod and every visitor, whatever clock their device is set to.
- Commanders are looked up by name, and their data and images come from Scryfall.
- Mana symbols are shown with the Mana font by Andrew Gioia.
- The owner chooses the accent color and the background pattern of the pod's page. A player may give each name they have claimed a line and an accent, from My profile.
- The owner chooses the pod's locality in the pod settings: the time zone the pod plays in, picked by country. A country with one time zone is one choice; one with several, such as the United States, offers one choice for each clock that keeps a different time. A pod keeps GMT+00 until one is picked. Trophies that depend on the time of day are read on the locality's clock, so a late game is late where the pod is. Seasons are never read on it: they turn over at midnight GMT+00 for every pod.
- Every pod has one banner, which is the cover at the top of its page: a scene chosen from seven drawn places, with every name on the pod's roster standing side by side in it. Any member of the pod may change the scene; a pod starts in Blind Eternities. A claimed name stands as the character of its account's player card. An unclaimed name stands as a shadow with a question mark.
- An account has one player card, built on My profile, and it stands for the account wherever its name appears. The account chooses the parts: a character assembled from a body, a hair style and a skin, the art the character stands in, the mana colors of the card's cost and a line of flavor text. A randomizer rolls the body, hair and skin. The card's other facts are never chosen: its title is the account's ID read as a title (the display name, a comma, and the hashtag name with its separators as spaces), and its collector line prints the ID itself, its generic mana is its level, its type is "Creature" and the title of that level, its stats are its lifetime wins over games, and its collector line counts the trophies it has earned over every pod. Until an account saves a card, a default one stands in. Only the account can change its card, and the card's character stands in the banner of every pod the account has a name in.
- Every account has a public profile at an address built from its two names, such as `/u/Vito/the_Powerful`, which belongs to no pod. It shows the account's player card and its games, wins, win rate and trophies over every pod it has a name in, and one row for each pod. A claimed name leads there from anywhere on the site, and hovering the name opens the account's card. A name nobody has claimed keeps a page and a card of its own in its pod.
- My profile is the account's own view of its public profile. When an account claims a name in a pod, that pod is linked from My profile. The page opens with the account's player card, with an Edit button that opens the tool for changing the card, beside its record over every pod: games, wins, win rate and trophies over everything, the record of every season, and how each commander has done (its games and wins, the turn it wins on and how one-sided its wins are). View stats opens the account's statistics page. Under that stands My Decks, where the account keeps its decks, each drawn by its commander's art with the deck's name under it, the way a game's characters line up on a selection screen; a deck is added with its commander, found on Scryfall, an optional nickname and an optional link. Then come the account's pods, each with its banner, and its record over every pod together and in each pod.
- The account's statistics page, at `/me/stats`, holds the whole record over every pod: games, wins, win rate, trophies, the turn wins come on, how one-sided the wins are, the seasons one by one, the commanders one by one with how fast and how cleanly each wins, and the trophies earned in each pod on their shelves.

- The top bar is the site's map, the same on every page. After the wordmark it links to The Best Pods for everyone, and, for an account only, to Mini-games and Report / Suggest, two screens that are not open yet. The wordmark leads home: the front door for a visitor who is not signed in, The Best Pods for an account. No page's own sections are linked in the bar.
- The top bar shows a signed-in account as the portrait of the character on its player card, at the far right, and prints no name. Hovering or pressing the portrait opens a menu with My profile, Settings and Sign out. Beside the portrait stands My Pods, which opens a list of the account's pods and, at the end, Create a pod. An account with no pod sees Create a pod in its place.

- A signed-in account has Settings, reached from the avatar's menu. It shows the account's ID and email, and holds: who may open the account's public profile (everyone, the default, or only the players in the account's pods); whether the profile lists the pods the account is in (on by default, and always shown to the account itself); who may see the account's extended stats, which are its record in each pod and its win rate (everyone, the players in the account's pods, or only the account); changing the password, which also signs out every other device; linking a Google account when Google is connected on the site, with the panel saying whether one is linked already and saying so when it is not connected; and signing out of every device. A visitor who may not open a profile is told so and sees nothing of it. The figures on the player card are always shown, and the account always sees its own record and its own pods.
- Commanders are listed by name with their mana symbols. Hovering a name shows Scryfall's picture of the card, and clicking the name opens the card's page on Scryfall in a new tab. On a pod's page the three commanders with the most wins also stand as their card's art, the way Scryfall crops it without frame or text, each in a pixel frame that follows the commander's colors; hovering the art shows the card and pressing it opens Scryfall.
- Every player's name on a pod's page stands beside a portrait of their character. A name nobody has claimed shows a dark silhouette with a question mark. In Most games together the two players' characters stand side by side in the pod's own scene, and in the trophy room each character stands at the end of their shelf.
- All pixel art is drawn from one palette of 64 colors and is shown at one pixel size (2 CSS px), or a whole multiple of it for the banner and the pod's own trophies. Nothing pixel art is scaled by a fraction, so no picture has uneven pixels.
- Several pods use the same app, and each pod keeps its own games.
- The site has administrators: the accounts on the app's own list of administrators. The first is appointed from the command line, because nobody is on the site yet to appoint them, and the others on the Admin page. Only an administrator may open that page, where they keep what the whole site shares and no one pod owns. An administrator may hide a pod from The Best Pods; its own page, its games and its trophies stay as they are, and the pod's owners are told why it is not on the board. An administrator may also write an announcement, shown as a strip under the top bar of every page, and switch off any of the choices pods and accounts make: a color scheme, a background, a place, a body, a hair style, a skin or a trophy. A switched-off choice leaves the pickers, but a pod or an account keeps one it already has; the choice every pod or card starts with stays offered; a switched-off trophy is no longer awarded while the ones already earned stay. An administrator may also upload a font to replace either of the app's two text fonts for the whole site, and a picture to replace any of the app's picture icons (the keys of the owner strip and of the sound key) or any of its pixel icons (the ten glyphs and the eight symbols of a player's card); the two icon fonts for mana and set symbols, the trophy motifs and the Google mark are never replaced. An administrator may also give a season a number and a look, one color scheme and one scene. A numbered season is named by its number; while it runs, its look dresses the front door and The Best Pods. Seasons keep the fixed calendar, and an administrator cannot change when one starts or ends.

## Capabilities and Constraints

Confirmed for each game record:

- Who played
- The commander each player used. An account keeps decks on My profile: each deck is a commander with an optional nickname of its own, such as "Roku goad" beside "Roku default", so two builds of one commander can be told apart, and an optional link to the deck's list, a video or a primer. The decks belong to the account, not to a pod: the same ones are offered in every pod where the account has a name when a game is recorded. A roster name nobody has claimed may still keep decks on the pod's settings, set up by whoever may record. A game keeps only the commander a player used, never the deck.
- How the game was won
- A one-sidedness score for the win
- The date of play
- The turn the game ended on
- The bracket the table played at, from 1.0 to 5.0 in tenths, because a table rarely sits exactly on a whole bracket; the whole numbers 1 to 5 are the brackets Wizards of the Coast names. It is asked of every game. Only the number is kept, because the bracket names belong to Wizards of the Coast and can change; the app shows the current name beside it. A new game starts at the bracket of the newest game that has one, over every season, so a pod that plays at the same bracket does not set it each time; it can be moved before saving.
- Which players had a turn 1 Sol Ring.

Confirmed statistics:

- Win rates, and a ranking by the Wilson score of the win rate: a careful estimate that gives a short record less credit, so a strong start cannot outrank a longer one. The section is called Leaderboard, and a hint beside "Rank" explains the ranking. Commanders are ranked by the Wilson score of their win rate in the same way wherever they are ranked: on the Statistics page, the pod page's Top commanders, the player page and My statistics.
- Experience and levels. A person's experience is the trophy points of every name they have claimed, in every pod, and 100 points make one level. The titles are Precon Pilot for levels 1 to 9, Netdecker for 10 to 19, EDHrec Gamer for 20 to 29 and Scryfall Doomscroller for 30 and up, until more titles are decided. The level stands beside a claimed name on the standings and on the player's page, and is the generic mana of the account's player card. The player's page also shows the title, the experience, the points left to the next level and the account ID. A name that nobody has claimed shows no level.
- Which three commanders win the most, shown on the pod's page as their card's art with their wins Under each commander stand the avatars of every player who won with it in the period on show, and hovering or pressing one opens that player's card.

- Games played
- The pair with the most games together on the pod's page, as their games together out of the games of the period, such as 13/22
- An All time choice pinned at the top of the Season menu on a pod's page, which shows the pod's record, the standings, the top commanders and the pair with the most games together over every season
- A pod bar on a pod's page, holding the pod's name, its rarest trophies and the season selector, that stays within reach while the page is scrolled, and keeps the visitor's place on the page when another season is chosen
- The person each player has played with the most, now on the statistics page
- Each player's own record over every season: games, wins, commanders and tablemates
- An account's record over every pod it has a name in, counted together and then pod by pod, on My profile
- The pod's record for the season on show, or over every season: games and game nights, trophies and pod points, the average bracket, how many seasons and since when, the player with the most wins and their share of all wins, the pod's place among pods as a percentile from the top, the best win rate, the longest run of wins and the three rarest trophies, which also stand beside the pod's name.
- How many ranked pods hold each trophy, shown only once at least five pods are ranked
- A detailed statistics page at `/<pod name>/stats`, with the demo's own at `/demo/stats`: each season, every commander, head to head for any two chosen players, in the games where both were at the table, how long games run, the brackets played, how many turn 1 Sol Rings each player had, runs of wins, the busiest nights, measured by the turns played at all of their tables, the favorite weekday and who each player has played most with

Confirmed ways to read the games:

- The game history is a list of rows, each one line on a laptop (the toggle, the date, the winner's portrait and name, the commander, the other players' portraits, the turn and the awards, each in a column that keeps its place from row to row) and a few short lines on a phone. A row shows at most four trophies, and when a game earned more it shows three and a badge counting the rest, which lists them on hover. A row opens to show everyone at the table with their commanders, who had a turn 1 Sol Ring, how the game was won, its bracket, the notes and its trophies. Five games show at a time, and a dated list is separated by month. A row opens by itself when the search finds its text only in the detail, or when the game was just saved.
- The game history can be searched by text, filtered by winner, player, turn range, winning commander, commander, one-sidedness range and season, and sorted. The search, sort and a Filters button take one row; the other filters open in a panel. The choices stay in the page's address.
- Whoever may record games in a pod can export all of its games as a CSV file, with the bracket in its column.
- Hovering over, focusing or clicking a player's name shows the player's card, with a link to their full page. A name nobody has claimed yet has a card of its own: it is titled with the name and "the Unclaimed", costs only the generic mana of the level its points in that pod reach, is a Creature of type Unknown, shows its wins and games in that pod, counts the trophies it earned in that pod, and carries a joke about the game as its flavor text. Its set symbol is the core set of the season the name first played in; every season is numbered 1 until seasons are numbered. A claimed name's card carries a set symbol rolled for the account, the same in every pod.
- A long page (the pod page, a player's page, the settings) carries a floating outline of its sections at the top right, just under the top bar. The mark of the section on screen is filled; pressing a mark brings that section to the top and leaves the keyboard there. The outline never sits on the pod's cover or on a control, and it hides behind dialogs and the award screen.
- Dropdowns, number fields and tooltips take the arcade look while keeping the keyboard behavior visitors expect.

Confirmed rules:

- Multiple pods from day one, and pods can be compared with each other.
- Games are entered by hand in a form after play.
- The pod's owner records and edits games, and may allow members to record.
- Seasons change every four months.
- The one-sidedness score runs from 1 (a close game) to 5 (a total blowout). Whoever records the game assigns it, and every game recorded now has one. Games recorded before it was asked show that it is missing until they are edited, as they do for the turn and the bracket.
- The bracket is asked of every game recorded now, like the turn and the one-sidedness.
- Games of one night stand in the order they were recorded: newest first lists the game recorded last at the top, and oldest first the game recorded first. No time is shown; the day and that order are enough.
- The turn a game ended on is required. Games recorded before it was asked show that it is missing until they are edited.
- A game records which players had a turn 1 Sol Ring. Games recorded earlier carry two old tags, "Turn 1 Sol Ring" and "One-sided win", which stay readable.
- Two-player games count as real records.

Confirmed trophies:

- The first 22 trophies from `docs/achievements.md` are awarded by the API right after a game is saved or edited. Each one plays its own award scene, badge and sound.
- The pod's trophies are shown in the trophy room on the pod page, one shelf for the pod and one for each player, and each player's trophies on the player's page. The game history shows the trophies each game earned.
- The trophy room shows icons only, with the pod's points on the left and the pod's trophies on the right. Only earned trophies are shown; there is no list of trophies still to earn. Each section of the pod page is framed like a card, with the section's name in a bar across the top.
- The Best Pods page ranks pods with at least five recorded games by trophy points, for all time and for the current season. - A pod's points are its own trophies plus the trophies its players earned in that pod; a player's trophies from their other pods never count.
- Every pod wears a tier that follows its points, the way a player wears a level: the first two tiers span 100 points each (a pod at 180 points shares the 100–199 tier) and every tier after them is twice as wide as the one before, so pods that score in the thousands still share a tier; the last tier is open. Each tier has a title, from Kitchen Table to Hall of Fame, kept in one small table in `shared/pod-tier.ts`. The board can show every tier at once or one tier from a rail of tiers. A signed-in account's board opens on the tier of its own pod, shows its place among the pods of that tier and on the whole board, and says how many points remain to the next tier; a pod held only by its owner key has no account and so leads no one's board.
- After a save that raised a pod's points and its place on the board, the last award hands over to The Best Pods, which plays the pod stepping up past the pods it passed. A rise inside a tier is a small climb; reaching a higher tier, or arriving on the board for the first time, adds the tier ladder and the new tier's banner. Skipping the awards skips the climb too.
- Every trophy is always on for every pod. A badge is kept forever, while its points follow the games that still exist.
- A pod that already had games when trophies arrived gets everything those games earned, marked as coming from the archive.

Decided, not built yet:

- Numbering the seasons, so that the set symbol of an unclaimed name can show the season the name first played in instead of always 1, and a chosen set symbol for each account in place of the rolled one. The numbering is built (the site's administrator gives each season a number); the chosen set symbol is not.
- The remaining trophies from `docs/achievements.md`, and a gallery where anyone can preview every award.
- While waiting to play, pod members can play mini-games, starting with a Magic version of One in a Krillion. The top bar already names Mini-games for an account, and the screen they will live on says it is not open yet.
- Report / Suggest, a place to report a problem or suggest an idea. The top bar already names it for an account, and its screen says it is not open yet.

Undecided:

- Positioning
- Whether any other memorable moment should be recorded per player, as the turn 1 Sol Ring is.

Project constraints from the repository:

- The app runs in the browser, with an API server and a Postgres database. The tables are described with Drizzle in `server/schema.ts`.
- Accounts use Better Auth with email and password.
- Card data and images come from Scryfall, whose rules must be followed: name the app in requests, keep to the rate limits, and show card images unaltered. The pixel-art characters, the card art and the expansion symbols are original and are not made from card images. Commanders are listed by name, never as sprites; where a commander's art is shown, it is Scryfall's own crop of the art, shown whole inside a frame.

## Brand Commitments

- Working name: MTGPod, taken from the repository folder name.
- No logo exists yet. The colors, type and voice are defined in `DESIGN.md`: the look is an arcade high-score screen, called "The High-Score Cabinet".

## Evidence on Hand

The repository holds no real game records. A made-up pod, "Thursday_Night#Pod", stands in as sample data; a pod's name has the shape of an account's ID (`DisplayName#HashtagName`) and is the pod's address. Its sample games mark the players who had a turn 1 Sol Ring.

## Product Principles

1. Memory comes first. A game record exists to make a past game fun to remember, not only to count wins, so details such as who had a turn 1 Sol Ring are part of the record.
2. Entry stays manual. A game is recorded by hand in a form after play.
3. Open to view, owned by the pod. Anyone can browse a public pod's games, and only the pod's owner and its recorders change them.
4. Every pod is equal. Any pod can record its games and be compared with others.
5. Seasons set the rhythm. Records and stats are grouped into four-month seasons that are the same for every pod.
6. Nobody has to sign up. A pod belongs to its creator, everyone they invite can record its games, and players are only names until they choose to claim one.
