---
version: 1
slug: "src-pages-pod-settings-tsx"
primary_target: "src/pages/pod-settings.tsx"
related_targets: ["src/components/player-settings-row.tsx","src/components/pod-skin-picker.tsx","src/components/section-pill.tsx","src/lib/pod-settings.ts","src/lib/section-pill.ts"]
---

# MTGPod · pod settings

## Scope

The owner's page: the pod's details and privacy, its look, its players, claimed names, keeping the pod safe, the members list, the owner link and the forget-key action, in a 768px column divided by 2px rules. The trophy switches section is gone; every trophy is on for every pod. The floating outline of the page's sections hangs at the top right, under the top bar (`src/components/section-pill.tsx`): pod details, the look, players, claimed names, keep this pod safe, members, the owner link and this browser, the last two only while this browser holds the key. The column keeps a 52px right lane for it below 840px, so no form field or save button ever sits under it.

## Mode

Operate. The owner makes one change at a time and reads the saved line beside the action that made it.

## Audience

The pod's owner, on a laptop after a game night or on a phone between games, holding either the owner link or an owner account.

## Job

Change what the pod is called, who can see its games, how it looks, who is on its roster and who may record, without ever losing the pod's key.

## Proof

The demo has no settings page; the owner's own pods carry no switched trophies now that the column is gone, so nothing was lost from the page. The remaining sections were checked from the page's own state: details, look, players, claimed names, members, owner link and this browser.

## Constraints

- Every section is separated by a 2px rule; heading type stays at 30px and body at 15–16px.
- The one fixed Action Red button on the page is Save details; the look saves in the pod's chosen accent.
- The owner key and a personal link's token are never printed except in the owner's own copy fields.
- Nothing may scroll sideways at 390, 768 or 1440 pixels.

## Direction

The High-Score Cabinet's back room: the same rules and type as the pod page, with no second visual language.

## Open decisions

The trophy switches section and the `#trophies` arrival from the trophy room were removed with the owner's decision that the switches go; the page no longer has a trophies section. The owner link's copy action is now called "Invite link", at the owner's request: the link itself is unchanged and still hands the pod to whoever holds it, so the sentence that it works like a password stays beside it.

A free name in the "Claimed names" rows now also takes a "Link by IGN" row (`src/components/link-name-by-ign.tsx`), so the owner can claim the name for the account whose handle it is instead of making a personal link. It is one field and one 40/44px outline action, with the API's refusal in a 2px Error Ink box under them. The members list names each account by its display name and its IGN.

The this-browser action now reads "Forget the owner key", the name the design gives it, instead of "Forget the owner key on this device": the shorter label fits the phone column beside the outline's lane, and the paragraph above it already says what forgetting does.

## Direction contract

**THESIS:** Pod settings is the pod's own quiet ledger: one 768px column, each section under a rule, its save action beside the line that says whether anything changed.

**OWN-WORLD:** Cabinet black ground, cream and soft inks, 2px Row Rules, the pod's accent on Save look, Action Red on Save details, no radius or shadow.

**STORY:** The owner renames the pod, chooses its accent and pattern, manages the roster and its claimed names, adds a member, copies the owner link and leaves knowing the key is saved.

**FIRST VIEWPORT:** The breadcrumb, the "Pod settings" display heading, one line on whether the pod is public or private, then the Pod details section with its ruled heading and form.

**FORM:** Extension of the established screens; no roll.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
