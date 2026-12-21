---
version: 1
slug: "src-pages-pod-settings-tsx"
primary_target: "src/pages/pod-settings.tsx"
related_targets: ["src/components/settings-sidebar.tsx","src/components/roster-row.tsx","src/components/commander-settings-row.tsx","src/components/quiet-action.tsx","src/lib/pod-settings-sections.ts","src/components/pod-skin-picker.tsx","src/components/pod-name-field.tsx","src/lib/pod-settings.ts","src/components/pixel-select.tsx","src/components/link-name-by-account-id.tsx","shared/pod-name.ts"]
---

# MTGPod · pod settings

## Scope

The owner's page, at `/<pod name>/settings`: the pod's details and privacy, its look, its players and members in one list, its commanders, keeping the pod safe, the invite link, the owner link and the forget-key action. Under the breadcrumb, the "Pod settings" heading and one line on whether the pod is public or private, a left sidebar of the sections (`src/components/settings-sidebar.tsx`) divides the page: from 1024px it is a 224px column that holds to the top of the window while the panels scroll, and below that a wrapping strip over the panel. The sections stand in three groups, The pod, People and Access, and the page shows one of them at a time in a 768px column; the section on screen lives in the address as `?section=<id>` (`src/lib/pod-settings-sections.ts`). Players, claimed names and members are one section, Players & members (`src/components/roster-row.tsx`): each name with its portrait, the account behind it once it is claimed and a Role dropdown, Invite for a name nobody has claimed, an inline Rename, and Add member after the last row; Commanders, the usual commander of each name, is a section of its own (`src/components/commander-settings-row.tsx`). The pod's name is one field, `PodNameField` (`src/components/pod-name-field.tsx`), which the create page uses too; under it a quiet line says the pod's address and, when a new name is typed, whether it is free. The page no longer carries the floating outline: the sidebar is its outline.

Delete pod is the last section of Access, for an owner only. It says what deleting does and offers Delete this pod; when anyone else is in the pod, its confirmation names the day the pod will be deleted, and when the owner is the only one in the pod the pod is deleted at once and the confirmation says that nothing brings it back. Once an owner has asked, the pod is archived and the page offers that one section alone, with an Amber-bordered notice of which owner asked, of the day the pod will be deleted, and of Cancel deletion. Invite, beside a name nobody has claimed, makes the name's personal link and copies it in one press: a panel under the row says that the link was copied, that it works once and that it stops working after five minutes, and shows the link itself when the browser would not copy it. Linking a name by an account's ID is not offered.

## Mode

Operate. The owner makes one change at a time and reads the saved line beside the action that made it.

## Audience

The pod's owner, on a laptop after a game night or on a phone between games, holding either the owner link or an owner account.

## Job

Change what the pod is called, who can see its games, how it looks, who is on its roster and who may record, without ever losing the pod's key.

## Proof

The page's name rules were checked in a real browser after they landed. An owner link opened on a pod made for the check kept its key in the browser under the pod's name; on the settings page the field read "This is the pod's name now. Its address is /Rename_Check%23Pod.", a new name typed with spaces was answered "That name is free. The pod will live at /Renamed_Check%23Pod." before saving, and after Save details the page sat at `/Renamed_Check%23Pod/settings` with the kept name in the field, the owner's controls still shown and this browser's owner key moved to the new name. Through the API, the old address answers 404 from then on and a name another pod holds is refused with a 409. The other sections were checked from the page's own state: details, look, players, claimed names, members, owner link and this browser.

The notice after a rename was checked in a real browser on a pod made for the check and removed afterwards. After Save details the page sat at the new address with the notice over the save row: its glyph and border were drawn, the two actions stood one under the other at 542 pixels with nothing scrolling sideways, its copy action answered the automated browser's refusal of the clipboard with the line that points to the Owner link section, and its attach action brought "Keep this pod safe" to the top and left focus on its heading. The notice for an account that already owns the pod, and the copied state of a copy the browser allows, were not seen in a browser.

## Constraints

- One section is on screen at a time, each opened by a Jersey 30px heading; body type stays at 15–16px.
- The sidebar names each section as its heading does, and the address names the section on screen as `?section=<id>`; a section whose key this browser does not hold is left out.
- The one fixed Action Red button on the page is Save details; the look saves in the pod's chosen accent.
- A pod's name is `DisplayName#HashtagName` (`shared/pod-name.ts`), unique over the site ignoring case, and it is the pod's address. A new name is asked about as it is typed (`GET /api/pod-name`); the pod's own name counts as free for the pod.
- A rename moves the page to the pod's new address, and carries this browser's owner key, its seen mark and any personal-link tokens with it, so the pod never looks locked on the browser that owns it.
- The owner key and a personal link's token are never printed except in the owner's own copy fields.
- Nothing may scroll sideways at 390, 768 or 1440 pixels.

## Direction

The High-Score Cabinet's back room: the same rules and type as the pod page, with no second visual language.

## Open decisions

On 20 December 2026 the owner asked for the page to be less cluttered and easier to navigate. Players, Claimed names and Members became one section, Players & members, and the page gained a left sidebar of its sections in place of the floating outline; one section is on screen at a time, and the section on screen lives in the address as `?section=<id>`. The roster rows show each name with its portrait at its left, the account behind it once it is claimed, a Role dropdown for that account, Invite for a name nobody has claimed, an inline Rename and Remove only for a name with no recorded games; Add member stands after the last row and opens the form that adds an account by email. The usual commander of each name moved to a section of its own, Commanders, because the owner asked that commanders are not added in the roster's section. The owner named the roles Owner and member; the page keeps the API's three roles, Owner, Recorder and Member, and the legend of what each may do stands over the list. A section whose form holds changes not saved yet carries an amber square in the sidebar, so leaving it does not lose sight of them.

On 20 December 2026 the settings gained an Invite link section above the Owner link section, shown while this browser holds one of the pod's keys and the visitor owns the pod: the invite link in a 3-row textarea with Copy link, and Make a new invite link, confirmed in a dialog, which stops the old link and is the way a pod made before invite links existed gets one. The Owner link section now says that the link owns the pod and is to be kept to itself, and its action reads Copy owner link. Forgetting the owner key forgets the invite key too, and the notice after a rename offers the new invite link rather than the owner link. The pod's name is the same two boxes as the create page.

The trophy switches section and the `#trophies` arrival from the trophy room were removed with the owner's decision that the switches go; the page no longer has a trophies section.

A free name in the "Claimed names" rows now also takes a "Link by IGN" row (`src/components/link-name-by-ign.tsx`), so the owner can claim the name for the account whose handle it is instead of making a personal link. It is one field and one 40/44px outline action, with the API's refusal in a 2px Error Ink box under them. The members list names each account by its display name and its IGN.

The this-browser action now reads "Forget the owner key", the name the design gives it, instead of "Forget the owner key on this device": the shorter label fits the phone column beside the outline's lane, and the paragraph above it already says what forgetting does.

A pod used to be renamed to any free text. At the owner's request the name now follows the account ID format and is the pod's address, so renaming changes the address: links anyone saved to the old name stop working, and the owner is told the new address under the field before saving. Only the browser that saves a new name moves its owner key to it, so at the owner's request the page then asks for the new owner link: an Amber-bordered notice with the links glyph stands over the save row of Pod details, saying that the pod has a new address and that any other browser or device that holds the owner link needs the new one. It offers "Copy the new owner link" while this browser holds the key, and "Attach an account" ("Attach this pod to my account" when signed in), which brings "Keep this pod safe" to the top. When the signed-in account is an owner of the pod, the notice says the pod is attached to the account and offers no attach action. The notice stays until the owner edits the name again, and it never prints the link: it copies it, and points to the Owner link section when the browser refuses the clipboard.

## Direction contract

**THESIS:** Pod settings is the pod's own quiet ledger, divided by a sidebar of its sections: one section on screen at a time in a 768px column, its save action beside the line that says whether anything changed, and the roster, its claims and its members as one list.

**OWN-WORLD:** Cabinet black ground, cream and soft inks, 2px Row Rules, the pod's accent on the sidebar's marker and on Save look, Action Red on Save details, no radius or shadow.

**STORY:** The owner renames the pod, chooses its accent and pattern, works through the roster, its claims and its members in one list, sets each usual commander, copies the owner link and leaves knowing the key is saved.

**FIRST VIEWPORT:** The breadcrumb, the "Pod settings" display heading, one line on whether the pod is public or private, then the sidebar of sections at the left and the Pod details panel with its heading and form at the right (the sections as a strip over the panel below 1024px).

**FORM:** Extension of the established screens; no roll.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
