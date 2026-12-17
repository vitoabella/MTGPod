---
version: 1
slug: "src-components-player-profile-tsx"
primary_target: "src/components/pod-banner.tsx"
related_targets: ["src/components/player-profile.tsx","src/components/banner-scene-picker.tsx","src/lib/pixel/avatar.ts","src/pages/profile-page.tsx"]
---

# MTGPod · pod banner

## Scope

The pod's banner: the cover at the top of the pod page, the same banner at the top of each of the pod's player pages, and a strip for each pod on My profile. It shows the scene the pod has set, with every name on the roster standing side by side. Any member of the pod changes the scene from the pod page. The characters come from each account's profile, where only the account itself can choose one.

## Mode

Operate. A picture that identifies the pod and who is in it at a glance. The scene is changed from the pod page; the characters are chosen on My profile.

## Audience

The pod's players, on phones at the table and on laptops later.

## Job

Answer "which pod is this, and who is in it?" before a single word is read.

## Proof

The demo pod: a City scene with Alex, Priya, Sam, Maya and Theo as their characters, and Jordan as a shadow. A pod with 16 names on a 390px phone: everyone whole and in order.

## Constraints

- The cabinet's world: flat colors, whole cells, no gradients, no radius.
- Official card images are never used or altered. Commanders are never drawn as sprites.
- Figures stand still when the system asks for reduced motion.
- The banner is a picture and takes no text.
- A character is built from the body, hair and skin of the account's player card, belongs to that account, is never set from inside a pod, and takes the accent of its name in that pod.
- The trophy case under the player page draws only the trophies earned in this pod, as 32px badges on the same shelf the pod page uses; no unearned trophy is shown.

## Direction

An extension of the pod page inside "The High-Score Cabinet".

## Open decisions

None. The single pod banner, the account's character, the member-chosen scene and Blind Eternities as the starting scene were chosen with the user. The characters are assembled from the body, hair and skin of each account's player card, a tool built with the user on 17 December 2026; the eight ready-made characters were removed at the user's decision, and an account without a saved card stands as the default character.

## Direction contract

**THESIS:** The banner is the pod's cover photo: a pixel stage where everyone in the pod stands together. It refuses the uploaded cover photo and the cropped card art.

**OWN-WORLD:** Cell-drawn scenes in seven flat palettes (five lands, a city at night and the cabinet's own dark), 2px rules and no radius. Figures are whole-cell characters. A name without a character is a still shadow with a question mark that floats above it.

**STORY:** The visitor recognizes the pod by its scene and its people by their characters before reading a word. A member picks the scene on the pod page; each account picks its own character on My profile and sees it appear in every pod at once.

**FIRST VIEWPORT:** As the pod page's cover, the banner spans the full width of the frame under the top bar, four to one from the sm breakpoint and five to two on a phone. Sky and a far layer fill the upper part, everyone stands on the lip of the ground in roster order, and a darker ground strip closes the bottom. A roster too large for that width makes the cover wider and shorter rather than hiding anyone.

**FORM:** Extension of an established surface; no roll.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
