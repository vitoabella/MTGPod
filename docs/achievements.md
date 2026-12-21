# Trophies: decided list

Changed on 16 December 2026: every trophy is always on for every pod, so the trophy switches described below are not built. A trophy that has not been earned is not shown at all, so a secret trophy no longer appears as a locked square. The Turn 1 Sol Ring trophy counts the games in which a player is marked as having had one, and the games recorded before that mark existed that carry the old tag.

Changed on 19 December 2026: a pod has a locality, the time zone its owner picks by country in the pod settings; a pod keeps GMT+00 until one is picked. A trophy that depends on the time of day is read on the locality's clock, so a game is late where the pod plays. Seasons are not read on it: a season turns over at midnight GMT+00 for every pod, so the countdown on a pod's page ends at the same moment everywhere, whatever clock the server or the visitor's device keeps.

Status: decided with the owner. The first 22 trophies are built: the recommended first
batch below (20), plus Combo Off and Battlecruiser. They are the trophies the app awards,
listed in `shared/trophies.ts`. The other 44, including the two checked when a season ends,
are still to build.

The twelve trophies marked "planned" were agreed first; the rest are decided too. Rules
are written so they can be turned into code. The owner's decisions are recorded at the
end.

## How points and tiers work

| Points | Meaning |
| --- | --- |
| 100 | A first step: everyone who plays gets it |
| 200 | Easy: a few games |
| 300 | Common: an ordinary season of play |
| 500 | Notable: a run, a habit, or a coincidence worth retelling |
| 800 | Hard: a long streak, a whole season, a whole table |
| 1200 | Showpiece: needs a long history or a rare table event |
| 2000 | Legend: the pod's signature story; at most one or two per pod |

- **Tiers:** a tiered trophy holds only its highest tier. The new tier's points replace
  the previous tier's points; they are not added to them.
- **Pod points:** the sum of the current value of a pod's own trophies. Each player's
  points are counted separately and are never added to the pod's points. The
  leaderboard ranks pods by their own points.
- **Secret:** a secret trophy shows as a locked square with no points until it is earned.
- **Switches:** the owner can switch any trophy off for a pod. A trophy that is off is
  never awarded and adds no points; anything it had already earned comes back if it is
  switched on again.

## Counting and awarding rules

- Every rule is computed over the pod's whole history unless it names a season.
- Games are ordered by day of play, then by the moment they were recorded.
- A game's season is the calendar season of its day of play.
- No rule sees a game of Season 0, all of 2026. That season keeps the games played before the site's first season and earns nothing from them: trophies and points are earned from Season 1 on, by games played in it or a later season.
- A trophy that depends on the time of day is read on the pod's locality, the time zone its owner picks in the pod settings. A pod with no locality keeps GMT+00. Seasons always turn over at midnight GMT+00, whatever the locality.
- Conditions are checked after a game is saved and after a game is edited.
- Every game records the turn it ended on, and the record form requires an answer. Late
  Night is the only trophy still waiting on a field: the time a game started.
- A trophy is awarded once per pod, or once per player for a player trophy.
- A trophy already earned is never taken away when a game is edited, deleted or
  back-dated, and never when the roster changes. Its points follow the games that still
  exist; its badge stays forever.
- When trophies are switched on for a pod that already has games, everything those games
  earned is awarded at once and marked as coming from the archive.
- A player who has never played can be removed from the roster. A player who has
  played can only be renamed, so earned trophies always stay with a name.

## Pod trophies (32)

### Milestones: the pod's history together

| Trophy | Rule | Tiers (points) | Rarity | Secret | New data |
| --- | --- | --- | --- | --- | --- |
| Rule 0 (planned) | After the save, the pod has at least 1 game. | none (100) | Certain, first game | No | No |
| The 99 (planned) | Count of all games in the pod, every season. Three games in a day count three. | 10 (200), 50 (500), 100 (800), 500 (2000) | 10 certain; 100 long-running; 500 very few | No | No |
| FNM | Count of different days of play that have at least one game. | 10 (200), 50 (500), 100 (800) | 10 certain; 100 only long-running pods | No | No |
| One More Game | Largest number of games sharing one day of play. | 2 (200), 5 (500), 8 (800) | 2 certain; 8 rare | No | No |
| Elder Dragon (planned) | Count of different seasons with at least 1 game; award at 5, then 10. Five seasons span at least 16 months. | 5 (800), 10 (1200) | Long-running pods only | No | No |
| Season Ticket | In the calendar year of the saved game, the pod has at least 1 game in all three seasons of that year. | none (300) | Certain for a pod that plays a full year | No | No |
| Still Going | The saved game's day of play is 365 days or more after the pod's earliest day of play. | none (500) | Long-running pods only | No | No |
| Nice | The pod's game count reaches exactly 69. | none (100) | Certain for any pod that passes 69 games | Yes | No |
| Palindrome | The pod's game count reaches 111, 222, 333 and so on. | none (100) | Certain for any pod that passes 111 games | Yes | No |

**Why the name:** Rule 0 is the pre-game talk where a pod agrees how it will play, so it fits the pod's very first game. The 99 are the cards that fill a deck beside its commander, and these games are the bulk of the pod's story. FNM is Friday Night Magic, the weekly night players meet to play. "One more game" is what every pod says at the end of a night. Elder Dragon Highlander is the format's old name and its elder dragons are the oldest cards, so it fits a pod that keeps going for seasons. Nice and Palindrome are number jokes and keep their plain names.

### Variety and exploration

| Trophy | Rule | Tiers (points) | Rarity | Secret | New data |
| --- | --- | --- | --- | --- | --- |
| Command Zone (planned) | Count of different commanders played in any seat of any game. A seat with no commander does not count; one commander played by two players counts once. | 10 (300), 20 (500), 40 (800), 75 (1200) | 10 easy; 75 only long-running, wide pods | No | No |
| WUBRG (planned) | One game where at least 5 seats have a commander with a color, and those commanders' colors together cover all five colors. | none (500) | Uncommon | No | No |
| The Color Pie | For each of the five colors, at least one game was won with a commander of that color. | none (500) | Common after a few seasons | No | No |
| Heads-Up | At least 1 game with exactly 2 players. | none (200) | Common: two-player games are ordinary records | No | No |
| Full House | One game with 6 players, then one with 8. | 6 (500), 8 (800) | Depends on pod size | No | No |
| Everyone Plays | Every player on the roster has appeared in at least 1 game. The roster must have at least 2 players. | none (300) | Certain for a small active pod | No | No |

**Why the name:** The command zone is where every commander waits to be played, so it fits a count of different commanders. WUBRG is the community's shorthand for the five colors, in their usual order. The color pie is Magic's map of what each color does and believes. Heads-up is the community's word for a two-player game. Full House and Everyone Plays stay plain because no running joke fits them.

### The group together

| Trophy | Rule | Tiers (points) | Rarity | Secret | New data |
| --- | --- | --- | --- | --- | --- |
| Anyone Can Win (planned) | In the season of the saved game, every player on the roster has at least 1 win in that season. The roster must have at least 3 players. | none (800) | Uncommon; much harder in a large pod | No | No |
| Arch Nemesis (planned) | Two players have been at the same table in 10, 25, then 50 games, in any season. | 10 (300), 25 (800), 50 (1200) | 10 certain; 50 rare | No | No |
| Round Robin | With n players on the roster (at least 4), there are n times (n minus 1) divided by 2 possible pairs. First tier: at least half of the pairs have shared a table. Second tier: all pairs have. | half (500), all (1200) | Easy with 4 players, very hard with 16 | No | No |
| Hat Trick | One day of play with at least 3 games and 3 different winners, then 5 different winners. | 3 winners (300), 5 winners (500) | Common | No | No |
| Shuffle | The longest run of games in a row in which every winner is different: 3, 5, then 8. | 3 (200), 5 (500), 8 (800) | 3 common; 8 uncommon | No | No |
| Mirror Match | Two players have shared at least 10 games, each of them has at least 3 wins in those games, and their win counts are exactly equal. | none (500) | Uncommon | No | No |
| Full Pod Table | The roster has between 2 and 8 players, and one game's table contains every player on the roster. | none (800) | Certain for small pods; impossible above 8 players | No | No |

**Why the name:** A mirror match is two players with the same deck playing an even game, so it fits two players whose win counts mirror each other. Shuffle is already Magic's word for randomizing a deck, here a run of games that never repeats a winner. The rest are plain because their rules are about the whole roster and no running joke fits.

### Moments and flavor

| Trophy | Rule | Tiers (points) | Rarity | Secret | New data |
| --- | --- | --- | --- | --- | --- |
| Turn 1 Sol Ring (planned) | Count of games flagged with "Turn 1 Sol Ring". | 1 (300), 10 (800), 25 (1200) | 1 common; 25 rare | No | No |
| Blowout | Count of games with a one-sidedness score of 5, or flagged "One-sided win". A game with both counts once. | 1 (300), 10 (800) | Common | No | No |
| Down to the Wire | Count of games with a one-sidedness score of 1. | 1 (200), 10 (500) | Common | No | No |
| Saga | Count of games with "how it was won" filled in. | 1 (100), 10 (300), 25 (500), 50 (800) | Certain if the group writes | No | No |
| Combo Off | Count of games that ended on turn 7 or earlier. | 1 (500), 5 (800) | Uncommon | No | No |
| Battlecruiser | Count of games that ended on turn 15 or later. | 1 (300), 5 (500) | Uncommon | No | No |
| Confirmed | A game is both flagged "One-sided win" and scored 5. | none (100) | Common | Yes | No |

The turn a game ended on is recorded and required, so Combo Off and Battlecruiser
need no new data.

**Why the name:** Turn 1 Sol Ring is the opening the whole community jokes about, the luckiest and most hated start in the format. A saga is a card that tells a story, so it fits games where the group writes down how the game was won. Comboing off is winning in one abrupt turn with a combo, the fastest way a Commander game can end, so it fits games that end by turn 7. Battlecruiser Magic is slow, huge, late-ending play, so it fits games that run to turn 15 or more. Blowout, Down to the Wire and Confirmed stay plain because their meaning is the joke.

### Secret trophies

| Trophy | Rule | Tiers (points) | Rarity | Secret | New data |
| --- | --- | --- | --- | --- | --- |
| The Gathering | The pod already had at least 10 games, and the saved game's day of play is 90 days or more after the latest day of play before it. | none (300) | Rare | Yes | No |
| Leap Day | The saved game's day of play is February 29. | none (800) | Very rare | Yes | No |
| 404 | After this save the pod's game count is exactly 404. | none (500) | Certain for any pod that passes 404 games | Yes | No |

**Why the name:** "The Gathering" is the second half of the game's name, and this badge is the group gathering again after months away. Leap Day and 404 are plain because no Magic word means them.

## Player trophies (32)

### Milestones and history

| Trophy | Rule | Tiers (points) | Rarity | Secret | New data |
| --- | --- | --- | --- | --- | --- |
| First Win | The player has won at least 1 game. | none (100) | Certain for anyone who wins once | No | No |
| Grinder | Count of games in which the player was at the table, in any season. | 10 (200), 50 (500), 100 (800), 250 (1200) | 10 certain; 250 long-running only | No | No |
| Winner | Count of games the player won. | 10 (300), 25 (500), 50 (800), 100 (1200) | 10 common; 100 long-running only | No | No |
| On the Play | The player was at the table in the pod's first game. | none (200) | Certain for the founders; impossible later | No | No |
| Veteran | The player has played in at least 10 different seasons. | none (800) | Long-running pods only | No | No |
| Mana Base | The player has at least 1 game in each of 6 calendar months in a row. | none (500) | Uncommon | No | No |
| Roulette | 10 games of the player in a row, each with a recorded commander, and no two of them the same commander. | none (500) | Uncommon | No | No |

**Why the name:** A grinder is a player who turns up and plays event after event. "On the play" is what you are when you take the first turn, so it fits being there for the pod's first game. A mana base is the set of lands a deck can count on every game, so it fits a player whose seat you can count on. First Win, Winner, Veteran and Roulette stay plain.

### Streaks and consistency

| Trophy | Rule | Tiers (points) | Rarity | Secret | New data |
| --- | --- | --- | --- | --- | --- |
| On a Roll (planned) | In the player's own games in order, the longest run of wins in a row. | 3 (300), 5 (800), 10 (1200) | 3 common; 10 very rare | No | No |
| Undying | The player wins a game that comes right after at least 5 losses in a row in the player's own games. | none (300) | Common over a few seasons | No | No |
| Board Wipe | A day on which the player played at least 3 games and won all of them. | 1 day (500), 5 days (1200) | 1 day uncommon; 5 days rare | No | No |
| In Response | The player wins a game in which another player at the table had won all of their own 3 games before it. | none (300) | Uncommon | No | No |
| Mana Screwed | 10 losses in a row in the player's own games. | none (200) | Common | Yes | No |

**Why the name:** Undying is a mechanic that brings a creature back after it dies, so it fits a win that comes right after a run of losses. A board wipe clears every creature at once, so it fits one player clearing every game of a night. "In response" is what a player says to interrupt someone else's plan, so it fits ending another player's run. Mana screw is when your lands never show up and nothing goes right, so it fits a run of losses. On a Roll stays plain.

### Domination

| Trophy | Rule | Tiers (points) | Rarity | Secret | New data |
| --- | --- | --- | --- | --- | --- |
| Boogeyman (planned) | In the season of the saved game, the player has won at least 1 game against every other player on the roster. "Against" means the other player was at the table in a game this player won. The roster must have at least 4 players. | none (1200) | Very rare in a pod above 6 players | No | No |
| Archenemy (planned) | The player wins a game in which every player who played in that season is at the table. The roster must have at least 3 players. | none (800) | Certain for pods of 8 or fewer; above 8 only when 8 or fewer players play that season | No | No |
| Giant Growth | The player wins a game in which every player at the table had played at least 5 earlier games, the winner had the lowest win rate of the table, and that win rate is at least 0.15 below the next lowest. | 1 (500), 5 (800) | Uncommon | No | No |
| Big Game | The player wins a game with 6 players, then one with 8. | 6 (500), 8 (800) | Depends on pod size | No | No |
| Rival | The player has at least 10 wins in games in which one particular other player was at the table, then 25. The award screen names that other player. | 10 (500), 25 (800) | 10 moderate; 25 rare | No | No |

**Why the name:** In the Archenemy format one player stands against the whole table at once, so it fits winning a game with the whole pod seated. A boogeyman is the player the rest of the table teams up against because they keep winning, so it fits beating every other player in a season. Giant Growth is the card that makes a small creature beat a big one, so it fits the underdog winning. Big Game and Rival stay plain.

### Commander mastery

| Trophy | Rule | Tiers (points) | Rarity | Secret | New data |
| --- | --- | --- | --- | --- | --- |
| The General (planned) | The most wins the player has with a single commander, counted from the commander the player used in the games they won. | 10 (800), 25 (1200), 50 (2000) | 10 hard; 50 very rare | No | No |
| Brewer | Count of different commanders the player has won with. | 3 (200), 5 (300), 10 (800), 20 (1200) | 3 easy; 20 only a deck collector | No | No |
| Mono Master | Count of colors in which the player has at least 1 win with a commander of exactly that one color. | 1 color (200), 3 (500), 5 (800) | 1 easy; 5 hard | No | No |
| First Cast | The player wins a game with a commander, and this is the first game of the pod in which that commander appears at any seat. | none (300) | Common | No | No |
| Pet Deck | 10 games of the player in a row with the same recorded commander, won or lost. | none (300) | Common for a one-deck player | No | No |

**Why the name:** Before the format was called Commander, the card was your general, so it fits the commander who wins most for one player. Brewing is building a new deck, so a brewer keeps winning with new ones. "Mono" is how the community says a deck of one color. A first cast is the first time a spell is played, so it fits a commander's first game in the pod. A pet deck is the deck a player always comes back to.

### Moments and flavor

| Trophy | Rule | Tiers (points) | Rarity | Secret | New data |
| --- | --- | --- | --- | --- | --- |
| Down to One | Count of wins with a one-sidedness score of 1. | 1 (200), 5 (500) | Common | No | No |
| Alpha Strike | Count of wins with a one-sidedness score of 5 or flagged "One-sided win". | 1 (200), 5 (500) | Common | No | No |
| Turn One Rock | The player wins a game flagged with "Turn 1 Sol Ring". | none (300) | Uncommon | No | No |

**Why the name:** Winning with one life left is the classic finish, so "down to one" fits a close win. An alpha strike is attacking with every creature at once to close the game out, so it fits a one-sided win. A mana rock is an artifact that makes mana, and a Sol Ring on turn 1 is the classic turn-one rock, so it fits winning a game that opened with one.

### Secret trophies

| Trophy | Rule | Tiers (points) | Rarity | Secret | New data |
| --- | --- | --- | --- | --- | --- |
| Dragon | The player wins a game with a commander whose card type includes "Dragon". | none (300) | Uncommon | Yes | No |
| Phasing | The player wins a game played 60 days or more after their previous game. A first game never counts. | none (300) | Uncommon | Yes | No |
| Late Night | The player wins a game that started at 22:00 or later, by the clock of the pod's locality. | none (300) | Common in a group of night owls | Yes | Yes: the time the game started |
| Heads-Up Win | The player wins a game with exactly 2 players. | none (300) | Common | Yes | No |
| Ramp | The player's first win comes in their 11th game or later. | none (300) | Uncommon | Yes | No |

**Why the name:** Phasing is when a permanent leaves and comes back later, so it fits a player who disappears for months and returns. Heads-up is the community's word for a two-player game. Ramp is what a deck does when it builds slowly toward a big finish, so it fits a first win that takes many games. Dragon and Late Night are plain.

### Checked when a season ends

These two cannot be awarded when a game is saved. They need a check when a season
ends, which happens three times a year.

| Trophy | Rule | Tiers (points) | Rarity | Secret | New data |
| --- | --- | --- | --- | --- | --- |
| Season Champ | When a season ends, exactly one player becomes Season Champ. They must have played at least 10 games in that season. The player with the most wins is champion. Ties on wins are broken in this order: 1. wins in the games of that season where every tied player was at the table (with three or more tied, a game counts only if all of them were there); 2. more games played in that season; 3. reaching the final win count first, in the order games were played; 4. name order. | none (1200) | One per season | No | No |
| Undefeated | When a season ends, the player played at least 8 games in it and won every one. | none (2000) | Very rare | No | No |

**Why the name:** Both names are plain: each says exactly what it awards.

## Joke trophies

Joke trophies are part of the game and are on by default. Mana Screwed, Confirmed, Nice
and Palindrome sit in their categories above as ordinary trophies, marked Secret, and the
owner can switch any of them off.

Participation, Wooden Spoon, Last Place and Second Place Again were left out because they
rank one person as the worst, and can be added later if the owner asks.

## Fairness

- **Almost every trophy can be farmed.** The owner types every record, so invented
  games can earn most trophies. Only the ones that need real earlier history stay
  honest for a while: Giant Growth, Boogeyman, Anyone Can Win, Season Champ
  and Undefeated.
- **Limits.** Badges are kept forever, while points follow the games that still exist, so
  deleting invented games removes their points but not their badges. Show the pod's size
  and game count next to its points on the leaderboard.
- **Pod size changes the difficulty of many trophies.**
  - A 16-player pod has up to 16 players earning player trophies; a 4-player pod has 4.
  - Round Robin has 6 pairs with 4 players, 28 with 8 and 120 with 16.
  - Boogeyman needs 3 opponents beaten in a season with 4 players, 7 with 8
    and 15 with 16.
  - Anyone Can Win needs every player to win once within four months.
  - Archenemy counts every player who played that season, so it stays earnable
    above 8 players. Full Pod Table cannot be earned above 8 players, because a table
    holds at most 8.
  - Arch Nemesis grows faster with big tables: one 8-player game adds a shared game to
    each of 28 pairs.
- **A cheaper way to add flavor trophies.** More flavor tags, such as first blood,
  commander damage or an infinite combo, would unlock a whole flavor category with less
  work than new fields on the record form.

## Recommended first batch (20)

The twelve planned trophies:

1. Rule 0
2. The 99
3. Elder Dragon
4. Command Zone
5. Anyone Can Win
6. Turn 1 Sol Ring
7. WUBRG
8. Arch Nemesis
9. On a Roll
10. Boogeyman
11. Archenemy
12. The General

Eight additions, all of which use counts the app already computes:

13. First Win (player): the first trophy any player can earn, and it proves the
    player-side award screen works.
14. Grinder (player): the player's counterpart of The 99.
15. Winner (player): wins are already counted in the standings.
16. Brewer (player): gives every deck a reason to exist.
17. Blowout (pod): makes the one-sidedness score worth filling in.
18. Down to the Wire (pod): the same score, rewarding close games instead of one-sided ones.
19. Saga (pod): rewards writing down how the game was won.
20. Hat Trick (pod): makes one long evening feel like an event.

Left out of the first batch: trophies that need a season-end check (Season Champ,
Undefeated), and Late Night, which still needs the time a game started. Combo Off and
Battlecruiser need no new data, because the turn a game ended on is recorded, so they can
join whenever.

Each trophy needs its own badge, sound and award scene. One scene per category first,
with a color change per trophy and per tier.

## Decisions from the owner

| # | Question | Decision |
| --- | --- | --- |
| 1 | Are trophies ever removed? | Keep the badge forever, and let the points follow the games that still exist. |
| 2 | What happens for a pod that already has games when trophies launch? | Award everything those games earned, marked as coming from the archive. |
| 3 | Is the 1 to 20 point scale right, or should scores be arcade-style numbers? | Arcade-style numbers: 100, 200, 300, 500, 800, 1,200 and 2,000. |
| 4 | Pods above 8 players can never earn Archenemy or Full Pod Table. Should those count every player who played that season instead? | Archenemy counts every player who played that season; Full Pod Table stays as it is, since a table holds at most 8. |
| 5 | What are the minimum roster sizes? Proposed: 3 players for Archenemy and Anyone Can Win, 4 for Boogeyman and Round Robin. | Use the proposed sizes. |
| 6 | Should the pod leaderboard rank by raw points or by points per player? | A pod's points count only its own trophies, and its players' points are kept separate. The board is ranked by the pod's own points, so pods of different sizes can be compared directly. |
| 7 | When players tie for most wins in a season, does Season Champ award everyone or nobody? | Award exactly one, and break the tie with the order in the Season Champ rule. |
| 8 | Are two-player games real records for this group? | Yes. Heads-Up and Heads-Up Win are ordinary trophies. |
| 9 | Should the record form ask for the turn the game ended on? | Yes, and the answer is required. |
| 10 | Should a game record when it started? | Not for now. Late Night is the only trophy that needs it. |
| 11 | Do the joke trophies exist, and can a loss badge be public when one player agrees and another does not? | Yes, they exist and are on by default; Mana Screwed, Confirmed, Nice and Palindrome are ordinary trophies. |
| 12 | Should a secret trophy show its point value before it is earned? | Show a locked square with no points. |
| 13 | Is the coin-operated vocabulary the right voice, or should some names be plain English? | Use Magic vocabulary and the community's running jokes, and a plain name when none fits. |
| 14 | Can the owner switch individual trophies off? | Yes, any trophy. |
| 15 | How many award scenes should be drawn and scored? | One scene per category first, with a color change per trophy and per tier. |
| 16 | When should the two season-end trophies be built? | Later, because they need a check when a season ends. |
