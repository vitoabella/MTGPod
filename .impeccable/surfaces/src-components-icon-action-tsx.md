---
version: 1
slug: "src-components-icon-action-tsx"
primary_target: "src/components/icon-action.tsx"
related_targets: ["src/assets/icons/add-player.png","src/assets/icons/invite-link.png","src/assets/icons/pod-settings.png","src/components/pixel-tooltip.tsx","src/lib/pod-actions.ts"]
---

# MTGPod · icon action

## Scope

One action of the pod page's owner strip, drawn as a square picture button: Pod settings, Invite link and Add player. The strip decides which of the three a caller sees (the owner's two, and Add player for everyone who may record); this component draws one and nothing else.

## Mode

Operate. Three small presses sit at the right of the owner strip, out of the way of the statement that says how the caller holds the pod.

## Audience

The pod's owner or a recorder, on a phone at the table or on a laptop after a game night. The action's name is not written on the page, so the name must survive every way of reaching it: a screen reader, the keyboard, a mouse and a finger.

## Job

Give three frequent owner actions the room of one strip row without spending the width that three words cost, and keep each one named and explainable.

## Proof

The in-memory test API's owner strip at 390, 768 and 1440 pixels: three 44px squares on the phone and three 40px squares from the md width, each 32px pixel picture on its own plate, each card inside the window, and no sideways scrolling. Keyboard focus opens each card, Enter runs the action, Escape closes the card, and a finger's first tap opens the card and its second runs the action. A copy keeps saying "Link copied. It works like a password: keep it to yourself." under the buttons, and its card says "Copied".

## Constraints

- The picture is a real Icons8 pixel icon, kept in `src/assets/icons` at 64px and drawn at 32px with `image-rendering: pixelated`, so its cells stay square.
- Nothing is rounded, shadowed or tinted: a 2px ink-soft rule, the cream picture, a cream border on hover and focus.
- 44px square on phones, 40px from md, so a thumb can find it.
- The name lives in `aria-label` and on the tooltip card, never in text on the page.
- A finger's press must not move focus into the button, or the card would open on that same tap and the action would run before the name was read.

## Direction

The High-Score Cabinet's quiet controls: a row of small square keys on the cabinet face, each with a printed pixel glyph, explaining itself only when asked.

## Open decisions

The strip was three text buttons (Pod settings, Copy owner link, Add player) at 44px, which carried the owner strip's width on a phone. The owner asked for icons in their place. The initials chip that stood beside each standing's name is gone with the highlight it toggled, so this component has no other caller.

## Direction contract

**THESIS:** Each owner action is one square key: a pixel picture in a 2px ruled box, named by its card and by its screen-reader name, never by words on the page.

**OWN-WORLD:** Cabinet black, cream ink, 2px ink-soft rules that brighten to cream, no radius, no shadow; the card is the app's existing square tooltip on the cabinet panel.

**STORY:** The owner reads "You own this pod." and sees three small keys at the right. Hovering or tabbing names the one under the pointer; pressing it opens the settings, copies the invite link or opens the add-player form, exactly as the text buttons did.

**FIRST VIEWPORT:** At 390px the strip is two rows: the statement with its Hint, then the three keys on their own line, right-aligned inside the cream-ruled bar.

**FORM:** Extension of the established pod page; no roll.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
