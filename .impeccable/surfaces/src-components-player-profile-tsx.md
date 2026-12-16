---
version: 1
slug: "src-components-player-profile-tsx"
primary_target: "src/components/player-profile.tsx"
related_targets: ["src/components/player-banner.tsx","src/pages/profile-page.tsx"]
---

---
version: 1
slug: "src-components-player-profile-tsx"
primary_target: "src/components/player-profile.tsx"
related_targets: ["src/components/player-banner.tsx", "src/pages/profile-page.tsx"]
---

# MTGPod · player banner

## Scope

The scene at the top of every player page, in real pods and in the demo, and one banner per pod on My profile. It shows the player's character and up to three showcase commanders in a chosen environment. The player who claimed the name, or anyone who may record in the pod, dresses it in the page's existing "Edit this page" form.

## Mode

Operate. A picture that identifies a player at a glance; the controls that dress it sit in the page's form.

## Audience

The pod's players, on phones at the table and on laptops later.

## Job

Answer "who is this player, and what do they play?" before a single word is read.

## Proof

The demo pod: dressed banners for Alex, Priya and Sam, and the defaults for Jordan, Maya and Theo.

## Constraints

- The cabinet's world: flat colors, whole cells, no gradients, no radius.
- Official card images are never used or altered. Commanders appear as their generated pixel sprites.
- Sprites stand still when the system asks for reduced motion.
- The banner is a picture and takes no text.
- The trophy case under the page draws only the trophies earned in this pod, as 32px badges on the same shelf the pod page uses; no unearned trophy is shown.

## Direction

An extension of the player page inside "The High-Score Cabinet".

## Open decisions

None. The scene, the roster of characters and the single showcase list were chosen with the user.

## Direction contract

**THESIS:** The banner is the player's title screen: a pixel stage where the player's character stands in front and their commanders stand beside them. It refuses the uploaded cover photo and the cropped card art.

**OWN-WORLD:** Cell-drawn scenes in seven flat palettes (five lands, a city at night and the cabinet's own dark), 2px rules and no radius. Figures are whole-cell sprites. The blank slate is a still shadow with a question mark that floats above it in the player's accent.

**STORY:** The visitor recognizes a player by character, commanders and scene before reading a word. The player picks a character, a scene and up to three commanders, and watches the banner change as they choose.

**FIRST VIEWPORT:** The banner spans the column above the name, three to one on a laptop and five to two on a phone. Sky and a far layer fill the upper third, the player's character stands front and center, commanders stand a little behind on either side, and a darker ground strip closes the bottom.

**FORM:** Extension of an established surface; no roll. seed: none (pinned), from the request "a banner that contains the player's character (default is a blank slate character looking like a shadow with a question mark) ... a customizable scene containing an environment, the player, and their choice of commanders (up to 3)".

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
