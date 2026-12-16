---
version: 1
slug: "src-components-statistics-view-tsx"
primary_target: "src/components/statistics-view.tsx"
related_targets: ["src/pages/pod-stats-page.tsx","src/pages/demo-stats-page.tsx","shared/stats.ts"]
---

# MTGPod · statistics page

## Scope

The public statistics page over a pod's whole history: Seasons, Commanders, Head to head, Played most with, How long games run, Brackets, Turn 1 Sol Ring, Runs of wins, and the busiest nights and favorite weekday for whoever may see the games. The Flavor section is gone; Turn 1 Sol Ring now lists the players who had one and how many games each had.

## Mode

Read. The page is scanned section by section for records, streaks and oddities.

## Audience

The pod's players and any visitor with the link. On a private pod the figures that name or count days of play stay with the owner and members.

## Job

Answer "what does this pod's history look like?" with the names and counts behind the standings.

## Proof

The demo pod's page at `/demo/stats` was checked at 390, 768 and 1440 pixels: its sections ran Seasons, Commanders, Head to head, Played most with, How long games run, Brackets, Turn 1 Sol Ring, Runs of wins, Busiest nights and Favorite weekday; the Turn 1 Sol Ring section read "Sam 4 games" and "Priya 1 game", no section or field said Flavor, and the page did not scroll sideways.

## Constraints

- Public, like the rest of the pod page; only dates of play are withheld on a private pod.
- The table and mobile list forms of each section keep their existing shapes.
- A section with no figure says so in one plain line rather than printing a zero.

## Direction

The High-Score Cabinet's statistics board: ruled section heads, whole cells for counts, names linked to the player pages, and no chart furniture.

## Decisions

- Turn 1 Sol Ring is one row per player who has one, most games first, with the count beside the name. A game recorded before the mark was asked names no player, so it does not appear here.
- The section takes the place Flavor held, so the page's reading order and the two-column rhythm at md stay the same.
