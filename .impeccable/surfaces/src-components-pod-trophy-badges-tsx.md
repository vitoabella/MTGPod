---
version: 1
slug: "src-components-pod-trophy-badges-tsx"
primary_target: "src/components/pod-trophy-badges.tsx"
related_targets: ["src/components/trophy-badge-button.tsx","src/lib/pod-trophy-badges.ts","src/lib/trophy-view.ts"]
---

# MTGPod · the pod's rarest trophies, beside its name

## Scope

Up to three of the pod's own rarest trophies as 32px badges beside the pod's name on the pod page and the demo page, followed by one `+N` placeholder that counts the pod's other earned trophies and leads to the trophy room. A player's trophies never appear here.

## Mode

Operate. The band stays a title; the badges are a short, pressable summary of what the pod has won.

## Audience

The pod's players and any visitor who opens the pod link, on a phone or a laptop.

## Job

Answer "what is this pod known for?" before the first board, and give a one-press way into the full trophy room.

## Proof

The demo pod: Elder Dragon (held by 1 of 14 pods), WUBRG (2 of 14) and Anyone Can Win (3 of 14), then `+10` because the pod holds 13 of its own trophies. Checked at 390, 768 and 1440 pixels: the badges wrap under the name on a phone, the card opens on hover and on keyboard focus, a press opens the award screen, and `+10` scrolls to the trophy room and puts focus on it.

## Constraints

- Badges are 32px and are never a size between the plate sizes.
- The order comes from the shared rarest rule: fewest ranked pods first; the highest step while fewer than five pods are ranked; then points, then display order.
- The placeholder is drawn in the badge style and reads `+N`, with an accessible name such as "10 more trophies. Go to the trophy room".
- No text below 13px, no radius, no shadow; the pod accent is only the hover and focus ring.
- Nothing may scroll sideways at 390, 768 or 1440 pixels.

## Direction

The High-Score Cabinet: three badges pinned beside the cabinet's title the way a cabinet shows its highest scores.

## Open decisions

The pod record's "Rarest trophy" plaque was removed with this change, since the three now stand beside the name.

## Direction contract

**THESIS:** The pod's name carries its three rarest trophies and a count of the rest. It refuses a trophy shelf in the pod band and any badge that is not pressable.

**OWN-WORLD:** The same pixel badges as the shelf, a square `+N` plate on the cabinet ground, a 2px rule, and the pod accent only on the hover and focus outline.

**STORY:** The visitor recognizes the pod's rarest wins at the title, opens the card the shelf uses, presses a badge to watch its award, or presses `+N` to reach the trophy room.

**FIRST VIEWPORT:** The display name in Jersey 15, then one row of badges that wraps under it on a phone; the tagline and privacy tag follow.

**FORM:** Extension of the established pod page; no roll.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
