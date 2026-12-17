---
version: 1
slug: "src-components-level-tag-tsx"
primary_target: "src/components/level-tag.tsx"
related_targets: ["src/components/standings.tsx","src/components/player-preview.tsx","src/components/player-profile.tsx","src/pages/profile-page.tsx","shared/level.ts"]
---

# MTGPod · level tag

## Scope

One small printed tag, "LV 24", beside a player's name on the standings, in the player preview, on the player's page and beside the display name on My profile. It carries nothing else: the title, the experience and what is left to the next level live in words on the player's page and on My profile.

## Mode

Read. A figure the eye picks up while scanning names, never a control.

## Audience

The pod's players and anyone following a link to a pod or a player, on a phone at the table or a laptop later.

## Job

Answer "how far along is this person?" in one glance, beside the name, without adding a column or a sentence.

## Proof

The demo pod at 390, 768 and 1440 pixels: Alex and Priya carry their levels on the standings, in the preview and on their player pages, and Jordan, whose name nobody has claimed, carries none. The sign-up screen and the form for an older account were checked at the same widths.

## Constraints

- The tag is a 2px-bordered square with 6px padding, Label type at 13px, no radius, no fill, no glow.
- Neutral inks only: the pod's accent paints rank one, headings and the main action, not a level.
- An unclaimed name draws nothing at all, not a placeholder.
- Screen readers hear "Level 24, EDHRec Gamer"; the visible tag stays two characters and a number.
- No sideways scrolling at 390, 768 or 1440 pixels.

## Direction

The High-Score Cabinet: state is printed, so the level is a printed mark like the Claimed tag and the NEW tag, not a badge with art.

## Open decisions

Titles were given to levels 1 to 39 and levels 40 and up keep the last rung until the owner decides them; the ladder is one small table in `shared/level.ts`.

## Direction contract

**THESIS:** The level is a printed stamp beside the name, read in the same glance as the name, and absent when nobody stands behind the name.

**OWN-WORLD:** Cream ink and faint ink inside a 2px Row Rule, square corners, Label type; the same printed-mark language as Claimed and NEW.

**STORY:** The visitor reads the name, sees its level, and opens the name for the whole story: title, experience and what the next level asks.

**FIRST VIEWPORT:** On the standings, "LV 24" sits right after the player's name and before the amber square of an unseen win.

**FORM:** Extension of the printed-mark components; no roll.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
