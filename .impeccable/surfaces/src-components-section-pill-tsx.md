---
version: 1
slug: "src-components-section-pill-tsx"
primary_target: "src/components/section-pill.tsx"
related_targets: ["src/lib/section-pill.ts","src/pages/pod-page.tsx","src/pages/demo-page.tsx","src/pages/player-page.tsx","src/pages/demo-player-page.tsx","src/pages/pod-settings.tsx"]
---

# MTGPod · the section outline

## Scope

A small floating outline of a long page's sections, set in the bottom-right corner of the window: one square marker per section, in the order the sections stand, with the section on screen filled in the pod's accent and the rest outlined. It hangs on the pod page and the demo pod (the pod record, the leaderboard, the game history and the trophy room), a player's page and the demo player page (seasons, most shared table, commanders and the trophy case), and pod settings (pod details, the look, players, claimed names, keep this pod safe, members, the owner link and this browser — the last two only while this browser holds the key).

## Mode

Navigate. A quiet always-reachable index for a long screen, never the page's subject.

## Audience

The same visitor as the page under it: a pod's players on phones at the table and on laptops later, and anyone reading a long record.

## Job

Answer "where am I on this page, and how do I get to another part without scrolling back to the top?" in one glance, then move the page there and leave the keyboard on the heading.

## Proof

Checked in the running app at 390, 768 and 1440 pixels on the demo pod, the demo player page and a throwaway pod's settings in headless Chrome: the markers, the filled marker following the scroll, a press that brings a heading to 12px under the top edge and leaves focus on it, the card with the section's name on hover and focus, the outline out of the way behind a modal dialog and the award screen, no sideways scrolling, and the immediate jump under reduced motion.

## Constraints

- Every marker is a 24px square target holding a 12px square mark; the mark is filled in the pod's accent when its section is on screen and 2px Row Rule when it is not.
- Each marker's accessible name is its section's heading; the outline itself is named "Sections of this page".
- The card is the shared square tooltip, opening to the left so it stays inside the window.
- A press never changes the address: no hash, no history entry.
- The outline leaves the bottom-right lane clear of the page's pressable controls; the page's content takes a wider right padding below the width where the window's margin takes over (its pages' `pr-13`, then `pr-6` once the margin alone clears it). The lane comes from the outline's own width, so the page never has a control under it.
- It is left out while a modal dialog or the award screen is open, and when the page does not scroll.
- Reduced motion turns the short smooth scroll into an immediate jump.

## Direction

The High-Score Cabinet: the cabinet's own edge, a strip of printed cells in place of a floating round button.

## Open decisions

- The outline is a column of markers at the right edge rather than a labelled tab; the section's name lives on the card, as it does on every other quiet control here.
- On phones and narrow laptops it takes a lane of its own rather than sitting on the page's content, because the brief asks that it cover nothing pressable. At 1240px and up (960/840 on the narrower player and settings pages) the window's margin is enough and the lane closes.

## Direction contract

**THESIS:** The outline is a column of printed cells on the cabinet's edge: the page's sections as small squares, the one you are reading filled in the pod's accent. It refuses the labelled sidebar and the round floating button.

**OWN-WORLD:** 2px Row Rule frame on Cabinet Panel, 12px squares on the cabinet's cell grid, the pod's accent as the only fill, the shared cream focus outline.

**STORY:** The visitor sees how far the page runs and which part of it they are in, then presses a square to carry that part to the top.

**FIRST VIEWPORT:** At the bottom-right corner, a narrow column of four or eight squares; the filled one marks the section whose heading last passed the line 120px under the top edge.

**FORM:** Extension of an established surface; no roll.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
