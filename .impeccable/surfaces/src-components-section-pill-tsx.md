---
version: 1
slug: "src-components-section-pill-tsx"
primary_target: "src/components/section-pill.tsx"
related_targets: ["src/lib/section-pill.ts","src/pages/pod-page.tsx","src/pages/demo-page.tsx","src/pages/player-page.tsx","src/pages/demo-player-page.tsx","src/pages/pod-settings.tsx"]
---

# MTGPod · the section outline

## Scope

A small floating outline of a long page's sections, hung at the top right of the window: one square marker per section, in the order the sections stand, with the section on screen filled in the pod's accent and the rest outlined. It stands 16px below the top bar's lower edge and 20px from the right edge, and keeps that line at every scroll position. It hangs on the pod page and the demo pod (the pod record, the leaderboard, the game history and the trophy room), a player's page and the demo player page (seasons, most shared table, commanders and the trophy case), and pod settings (pod details, the look, players, claimed names, keep this pod safe, members, the owner link and this browser — the last two only while this browser holds the key).

## Mode

Navigate. A quiet always-reachable index for a long screen, never the page's subject.

## Audience

The same visitor as the page under it: a pod's players on phones at the table and on laptops later, and anyone reading a long record.

## Job

Answer "where am I on this page, and how do I get to another part without scrolling back to the top?" in one glance, then move the page there and leave the keyboard on the heading.

## Proof

Checked in the running app at 390, 768 and 1440 pixels on the demo pod, the demo player page and a throwaway pod's settings in headless Chrome: the markers, the filled marker following the scroll, a press that brings a heading to 12px under the top edge and leaves focus on it, the card with the section's name on hover and focus, the outline out of the way behind a modal dialog and the award screen, no sideways scrolling, and the immediate jump under reduced motion. After it moved to the top right, the demo pod was checked again at the same three widths: the outline's top edge stands 16px under the top bar (82px at 1440, 126px at 768, 152px at 390), it is drawn at once at 1440 where the cover ends before its lane, and at 768 and 390 it is left out at the top of the page and drawn once the cover's lower edge has passed its top edge, so no figure on the cover is hidden by it.

## Constraints

- Every marker is a 24px square target holding a 12px square mark; the mark is filled in the pod's accent when its section is on screen and 2px Row Rule when it is not.
- Each marker's accessible name is its section's heading; the outline itself is named "Sections of this page".
- The card is the shared square tooltip, opening to the left so it stays inside the window.
- A press never changes the address: no hash, no history entry.
- The outline hangs from the top bar's lower edge, measured each time the page is measured, so it never sits on the bar's own controls; the bar is not fixed, so the line is the same at every scroll position.
- The outline leaves its lane at the right edge clear of the page's pressable controls; the page's content takes a wider right padding below the width where the window's margin takes over (its pages' `pr-13`, then `pr-6` once the margin alone clears it). The lane comes from the outline's own width, so the page never has a control under it.
- It never sits on a pod's cover. A page marks the part that must stay clear with `data-section-pill-wait`; the outline is left out while that part still reaches its lane below its top edge, and is drawn once the part has scrolled up past that edge, or at once when the part ends before the lane, as the cover does on a wide window.
- It is left out while a modal dialog or the award screen is open, and when the page does not scroll.
- Reduced motion turns the short smooth scroll into an immediate jump.

## Direction

The High-Score Cabinet: the cabinet's own edge, a strip of printed cells in place of a floating round button.

## Open decisions

- The outline is a column of markers at the right edge rather than a labelled tab; the section's name lives on the card, as it does on every other quiet control here.
- On phones and narrow laptops it takes a lane of its own rather than sitting on the page's content, because the brief asks that it cover nothing pressable. At 1240px and up (960/840 on the narrower player and settings pages) the window's margin is enough and the lane closes.
- The owner asked for the outline at the top right rather than the bottom right. It hangs from the top bar's lower edge instead of the window's own top edge, because the bar is not fixed and an outline pinned to the corner would sit on the bar's account corner at the top of the page; hanging it from the bar moves nothing while the page scrolls. On a pod's cover, which runs the full width of the frame and so is not in the lane, the outline waits for the cover to pass rather than standing on the roster.

## Direction contract

**THESIS:** The outline is a column of printed cells on the cabinet's edge: the page's sections as small squares, the one you are reading filled in the pod's accent. It refuses the labelled sidebar and the round floating button.

**OWN-WORLD:** 2px Row Rule frame on Cabinet Panel, 12px squares on the cabinet's cell grid, the pod's accent as the only fill, the shared cream focus outline.

**STORY:** The visitor sees how far the page runs and which part of it they are in, then presses a square to carry that part to the top.

**FIRST VIEWPORT:** At the top right, a step under the top bar, a narrow column of four or eight squares (on a pod's page, once its cover has passed); the filled one marks the section whose heading last passed the line 120px under the top edge.

**FORM:** Extension of an established surface; no roll.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
