---
version: 1
slug: "src-pages-leaderboard-page-tsx"
primary_target: "src/pages/leaderboard-page.tsx"
related_targets: ["src/components/site-header.tsx","src/lib/leaderboard-view.ts","src/components/status-panels.tsx","src/pages/home.tsx","src/components/visitor-only.tsx","src/components/awards/sound-toggle.tsx","src/components/pod-board.tsx","src/components/awards/climb-screen.tsx","shared/pod-tier.ts","src/lib/board-movement.ts"]
---

# MTGPod · Pods

## Scope

The public board of pods at `/leaderboard`, called Pods: a 960px column headed "Pods", with an All time / This season switch above a table that ranks pods by their trophy points. A pod's figure is its own trophies plus the trophies its players earned in that pod. For a visitor who is not signed in, the top bar's link to it reads Pods, its breadcrumb reads "Home › Pods", and its document title is "Pods · MTGPod". The address stays `/leaderboard`. The same board is what an account sees at home: `src/pages/home.tsx` shows it at `/` to a signed-in account, without the trail, and shows the front door to everyone else. The top bar (`src/components/site-header.tsx`) is the site's map for both: a visitor gets the Pods link and the demo pod, an account gets neither and reaches the board through the wordmark.

Since 17 December 2026 the board is also a tier ladder. Every pod wears a tier that follows its points (`shared/pod-tier.ts`): the first two tiers span 100 points each and every tier after them is twice as wide as the one before, so pods that score in the thousands still share a tier, and each tier has a title. A tier rail under the scope switch narrows the table to one tier; an account's board opens on the tier of its own pod, with a strip that names that pod, its place in its tier and its place overall. After a save that lifts a pod in the board, the award screen's last award hands over to this page, which plays the pod's climb (`src/components/awards/climb-screen.tsx`): the pod steps up past the pods it overtook, and a new tier adds the ladder and the new tier's banner.

## Mode

Operate. A visitor compares pods on one screen; the world shows up in type, palette and rules, not in extra ornament. The climb is the one moment the page performs.

## Audience

Pod owners and players from other pods, mostly signed out, arriving from the top bar to see where their pod stands; and any signed-in account, for which this board is the home page and whose own pod leads the board.

## Job

Answer "where does this pod stand, and how do the pods compare?" in seconds: for an account, first among the pods of its own tier; for everyone, across the whole board. Then lead to a pod's own page.

## Proof

The demo pod's own page shows the board's cell shape (2nd of 14 pods) as sample data; with the owner's pod data under five games each, the board shows its empty state. The two readers were checked in headless Chrome at 1440 and 390 pixels with the session request answered as a signed-in account: at `/` the account gets the board with the heading "Pods" and no trail, its top bar reads only the wordmark, the sound key, the account's name, My profile and Sign out, and neither the Pods link nor the demo pod is drawn; at `/leaderboard` a visitor gets the trail "Home › Pods", the Pods link, the demo pod and Sign in. The developer's board gallery at `/dev/board` (development only, never linked) draws the tiered table, the tier rail and the account's strip with sample pods, and plays the three climb scenes: a climb, a promotion and a debut.

## Constraints

- Readable at 390px, 768px and 1440px without sideways scrolling.
- A pod's points are its own trophies plus the trophies its players earned in that pod; a player's trophies from other pods never count.
- Only pods with five recorded games are listed, and the five-game floor is repeated in the footer.
- A pod's tier is worked out from the same points its rank comes from, in the scope on show; a tier never changes a pod's rank, it only groups the board.
- The Pods link and the demo pod belong to a visitor who is not signed in; neither is drawn for an account, and neither is drawn until the app knows which is asking.
- The trail "Home › Pods" is drawn for a visitor only: for an account this page is home.
- The footer's one link is Create a pod, which serves both readers; the way to open a pod by its link stays on the front door.
- An account's pods are read from `/api/me`; a pod held only by its owner key has no account and so leads no one's board.
- The climb is handed over in the tab's own navigation state and carries a pod's address, ranks, points and tiers only: never an owner key, a claim token or a session.

## Direction

The app's chosen Arcade High Score direction, applied to a second screen: the cabinet face as a plain page, a ruled heading and 2px row rules, gold for rank one only. The board of pods is the one place the gold rank appears outside a pod's own page. The tiers make the board a ladder: a rail of tier cells above the table, a tier band over each group of rows, and a printed tier tag with a ten-cell bar to the next tier on every row.

## Open decisions

- Whether the board should keep the word "leaderboard" anywhere; the app now uses that word for a pod's own standings only.
- The tier widths and titles are one small table in `shared/pod-tier.ts`. Whether a pod should also wear a plain level, its points over 100, beside its tier is not decided.

## Direction contract

**THESIS:** One ranked list of pods, read like a score table and cut into a ladder of tiers: rank, pod, tier, points, games, trophies. The table stays a table; the ladder shows as printed bands and cells, never as cards, tiles or a chart.

**OWN-WORLD:** Cabinet black ground, cream and soft inks, Jersey numerals for rank, tier and points, 2px rules, no radius; Arcade Gold reserved for first place and the frame of the chosen scope and tier; Amber for the account's own tier and for a row that has just climbed.

**STORY:** A visitor picks All time or This season and a tier from the rail, or reads every tier at once, and opens the pod that interests them. An account finds its own pod's tier already chosen, reads its place there and overall, and opens its pod. After a save that lifts a pod, the last award gives way to the climb: the pod steps up past the pods it overtook, a new tier raises its banner, and the board waits underneath with the row marked.

**FIRST VIEWPORT:** The top bar, with its Pods link and its Demo pod action for a visitor and its account corner for an account; for a visitor the breadcrumb, then the display heading "Pods", one short paragraph on what the points mean, the scope switch under a 2px rule with the period named at its right, the tier rail (every tier that has pods, each with its count, the chosen one framed in gold, the account's own marked in amber), for an account the strip that names its pod and its two places, the five-game note, then the table (a stacked list below 640px) or the bordered empty state.

**MOTION:** One authored sequence, the climb, in whole-cell steps: the pod's row rises one slot at a time over the pods it passes, its rank and points step with it, and a promotion follows with the tier ladder and the new tier's banner. Everything else on the page is still; reduced motion shows each scene's final frame and nothing else moves.
