---
version: 1
slug: "src-pages-profile-page-tsx"
primary_target: "src/pages/profile-page.tsx"
related_targets: ["src/components/player-card.tsx","src/components/player-card-editor.tsx","src/components/player-preview.tsx","src/lib/pixel/avatar.ts","src/lib/pixel/card-art.ts","src/lib/pixel/set-symbols.ts","src/lib/player-card-view.ts","shared/api.ts","shared/level.ts","server/routes/me.ts"]
---

# MTGPod · My profile

## Scope

A signed-in account's own page, reached from the account corner (its home is the Pods board): its display name, IGN, level and title, its experience over every pod, then its player card, its pods with the banner of the name claimed in each, and its record over every pod together. The player card is a pixel-art Magic card front that stands for the person everywhere: it opens when a name is hovered or pressed in a pod, and its character stands in every banner and portrait.

## Mode

Operate, on a page that is otherwise Read: the identity block answers a question, and the player card is a tool with one save.

## Audience

The signed-in player, on a phone after a game or a laptop later.

## Job

Answer "what is my handle, how far along am I, and which pods am I in?" before anything else, then let the account build the card the rest of the pod will see beside its name.

## Proof

Checked in the running app: the card tool at a 1000-pixel viewport (`.impeccable/review/profile-card-desktop.jpeg`) and in a 390-pixel frame (`.impeccable/review/profile-card-phone.jpeg`), and at 320 pixels, where the card takes its smallest size and the mana cost drops under the name. A card was changed in every part, saved, and read back after a reload. The same card was opened from a name on the demo pod for a claimed name (`.impeccable/review/demo-card-claimed.jpeg`) and for one still to be claimed (`.impeccable/review/demo-card-unclaimed.jpeg`). Not opened: a 1440-pixel viewport, which uses the same two columns with more room.

## Constraints

- The account's name is labelled "Display name"; the handle is labelled "IGN" and shown in the casing its person typed.
- Experience is the trophy points of every roster name the account has claimed, over every pod; the level is one per person, counted at 100 points a level.
- The level tag beside the display name is the same component the standings use.
- The email stays a quiet line under the name, in Soft Ink.
- The card's title is the account's display name, its generic mana cost is its level, its subtype is the title of that level, its stats are its lifetime wins over games, and its bottom line counts the trophies it has earned over every pod.
- The card's parts are modular: body, hair, skin, art, mana colors and flavor text are saved together with one action. Randomizer rolls body, hair and skin.
- The eight ready-made characters are gone: an account without a saved card stands as the default modular character.
- Only colors of the Cabinet 64, whole cells at a whole pixel, no radius, no gradients.
- No sideways scrolling at 320, 390, 768 or 1440 pixels.

## Direction

An extension of My profile inside "The High-Score Cabinet". The card is drawn with the frame a board already uses, so it belongs to the cabinet while reading as a Magic card front.

## Open decisions

Decided with the owner: the card's title, the removal of the ready-made characters and the single save. Still open and parked: the expansion symbol is rolled per card, and the season on an unclaimed name's symbol is always 1 until seasons are numbered.

## Direction contract

**THESIS:** The player card is a character-creation bench whose canvas is the card itself. It refuses the grid of nine ready-made thumbnails and the avatar-builder form: the card stays on screen and every control redraws it at once.

**OWN-WORLD:** A card in the board's frame: an ink outline, a lit step and a shaded step, colored by the card's mana colors (one color its own, several gold, none the gray of an artifact). Pixel mana discs in the name bar, a cream text box set in Action Ink, the art in a notched window, and the collector line in the frame's shaded step. Around it Cabinet Black, Row Rule panels, Label captions, Outline actions and one accent save.

**STORY:** The player sees the card they already carry, rolls or tunes a body, a hair and a skin, picks the art and the mana colors, writes one line of flavor text and saves. From then on the card opens from their name in every pod, and their character stands in every banner.

**FIRST VIEWPORT:** The "Display name" caption, the name in display type with its level tag, the email and one line of IGN, title, experience and the next level. Under the ruled heading "Your player card", the card at the left at the largest whole pixel its column holds, held in place while the page scrolls, and at the right one column of parts: Character (body, hair, skin, each a row of choices that show the card's other parts), Art, Mana colors, Flavor text with its count, then a ruled status line with Randomize and Save card at its right. On a phone the card stands alone, centered, above the parts.

**FORM:** Extension of My profile; no roll. Seed: none (pinned) "we make it look like a pixel-art version of the frontside of a magic the gathering card. This will be known as the player card."

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
