---
version: 1
slug: "src-components-trophy-case-tsx"
primary_target: "src/components/trophy-case.tsx"
related_targets: ["src/components/trophy-badge-button.tsx","src/lib/trophy-view.ts","src/components/pod-trophy-badges.tsx"]
---

# MTGPod · trophy room

## Scope

The last board of a pod's page: the pod's points and its own shelf on one row, then one shelf per roster name, and the same earned-only shelf on a player's page. Trophies are worked out by the shared rules and arrive as earned awards; the room never draws an unearned trophy.

## Mode

Operate. The visitor reads the number first, then looks along the shelves; each badge is one press away from replaying its award.

## Audience

The pod's players on a phone at the table and anyone who followed a link to the pod, including visitors who are signed out.

## Job

Answer "what has this pod won, and what did each player earn here?" in one screen, and let a badge replay its award.

## Proof

The demo pod at 390, 768 and 1440 pixels: 13 pod trophies on one shelf, six player shelves with their own points, and a combined figure of 15,700 pod points. The badges open their square card on hover and on keyboard focus, and a press on a badge opens the award screen.

## Constraints

- Icons only: every badge is 32px, a multiple of 16, drawn on the 16 by 16 plate.
- Earned trophies only; no "still to earn" row and no locked squares.
- The pod's points are its own trophies plus the trophies its players earned in this pod. A player's trophies from another pod never count.
- Flat and square: 2px rules, no radius, no shadow; the shelf drops to the cabinet black inside the board.
- No sideways scrolling at 390, 768 or 1440 pixels.

## Direction

The High-Score Cabinet: a trophy room kept as a cabinet's display shelves, not as a card grid or an achievement wall.

## Open decisions

None added by this change. The former density switch and the "Still to earn" row were removed with the owner's decision that unearned trophies are not shown.

## Direction contract

**THESIS:** A pod's trophy room is a pair of ruled shelves: the points stand on the left and the pod's own trophies to their right, with each player's shelf below under their own points. It refuses plaques, progress bars and any locked badge.

**OWN-WORLD:** Cabinet black inside a 2px Row Rule, a 4px ledge with a bracket at each end, 32px pixel badges, cream and soft inks, the pod accent on the points figure. No radius, shadow or gradient.

**STORY:** The visitor sees the pod's total, follows the shelf badge by badge, opens a card that names the trophy, its step, its points and how many pods hold it, then presses it to watch the award. Below, each name carries its own points and the trophies it earned in this pod.

**FIRST VIEWPORT:** The ruled heading "Trophy room", then the points figure with a Hint beside it and the pod's shelf on the same row from the md width; the shelves of Players follow under a rule.

**FORM:** Extension of the established pod page; no roll.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
