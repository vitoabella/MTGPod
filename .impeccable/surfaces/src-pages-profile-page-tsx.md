---
version: 1
slug: "src-pages-profile-page-tsx"
primary_target: "src/pages/profile-page.tsx"
related_targets: ["src/components/level-tag.tsx","src/components/pod-banner.tsx","shared/level.ts","server/routes/me.ts"]
---

# MTGPod · My profile

## Scope

A signed-in account's home: its display name, IGN, level and title, its experience over every pod, then its character, its pods with the banner of the name claimed in each, and its record over every pod together.

## Mode

Read, with two ways to change things: the character, saved as it is chosen, and the line and accent of the name claimed in a pod.

## Audience

The signed-in player, on a phone after a game or a laptop later.

## Job

Answer "what is my handle, how far along am I, and which pods am I in?" before anything else, then let the account dress its name and its character.

## Proof

The page's own states were checked from its data: an account at level 1 with nothing claimed, and a claimed account with experience over two pods. The signed-in page was not opened in the browser because the running API predates this change.

## Constraints

- The account's name is labelled "Display name"; the handle is labelled "IGN" and shown in the casing its person typed.
- Experience is the trophy points of every name the account has claimed, over every pod; the level is one per person, counted at 100 points a level.
- The level tag beside the display name is the same component the standings use.
- The email stays a quiet line under the name, in Soft Ink.
- No sideways scrolling at 390, 768 or 1440 pixels.

## Direction

The High-Score Cabinet: the player's own card on the cabinet face, the same rules and type as a pod page, with the level as a printed tag.

## Open decisions

None. The owner decided the experience is the sum over every pod and the level is per person, not per pod.

## Direction contract

**THESIS:** The account's card: display name and level at the top, then the handle, the title, the experience and what the next level asks, then the pods.

**OWN-WORLD:** Cream ink on Cabinet Black, a 2px rule under the identity line, Label captions in Soft and Faint Ink, the printed LV tag.

**STORY:** The player reads who they are at the table, sees how far their history has carried them, and opens the name they hold in each pod.

**FIRST VIEWPORT:** The "Display name" caption, the name in display type with its level tag, the email, then one line of IGN, title, experience and the next level.

**FORM:** Extension of My profile; no roll.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
