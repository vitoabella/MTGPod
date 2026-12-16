---
version: 1
slug: "src-pages-leaderboard-page-tsx"
primary_target: "src/pages/leaderboard-page.tsx"
related_targets: ["src/components/site-header.tsx","src/lib/leaderboard-view.ts","src/components/status-panels.tsx"]
---

# MTGPod · Pods

## Scope

The public board of pods at `/leaderboard`, renamed from Leaderboard to Pods: a 960px column headed "Pods", with an All time / This season switch above a table that ranks pods by their trophy points. A pod's figure is its own trophies plus the trophies its players earned in that pod. The top bar's link to it reads Pods, its breadcrumb reads "Home › Pods", and its document title is "Pods · MTGPod". The address stays `/leaderboard`.

## Mode

Operate. A visitor compares pods on one screen; the world shows up in type, palette and rules, not in extra ornament.

## Audience

Pod owners and players from other pods, mostly signed out, arriving from the top bar to see where their pod stands.

## Job

Answer "where does this pod stand, and how do the pods compare?" in seconds, then lead to a pod's own page.

## Proof

The demo pod's own page shows the board's cell shape (2nd of 14 pods) as sample data; with the owner's pod data under five games each, the board shows its empty state.

## Constraints

- Readable at 390px, 768px and 1440px without sideways scrolling.
- A pod's points are its own trophies plus the trophies its players earned in that pod; a player's trophies from other pods never count.
- Only pods with five recorded games are listed, and the five-game floor is repeated in the footer.

## Direction

The app's chosen Arcade High Score direction, applied to a second screen: the cabinet face as a plain page, a ruled heading and 2px row rules, gold for rank one only. The board of pods is the one place the gold rank appears outside a pod's own page.

## Open decisions

- Whether the board should keep the word "leaderboard" anywhere; the app now uses that word for a pod's own standings only.

## Direction contract

**THESIS:** One ranked list of pods, read like a score table: rank, pod, points, games, trophies. The screen refuses cards, tiles and any comparison graphic.

**OWN-WORLD:** Cabinet black ground, cream and soft inks, Jersey numerals for rank and points, 2px rules, no radius; Arcade Gold reserved for first place and the frame of the chosen scope.

**STORY:** The visitor picks All time or This season, reads the column that matters, and opens the pod that interests them.

**FIRST VIEWPORT:** The top bar with its Pods link current, the breadcrumb, the display heading "Pods", one short paragraph on what the points mean, the scope switch under a 2px rule with the period named at its right, the five-game note, then the table (a stacked list below 640px) or the bordered empty state.
