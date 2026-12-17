---
version: 1
slug: "src-components-link-name-by-ign-tsx"
primary_target: "src/components/link-name-by-ign.tsx"
related_targets: ["src/pages/pod-settings.tsx","src/lib/api.ts","server/routes/claims.ts"]
---

# MTGPod · link a name by IGN

## Scope

One row under a roster name nobody has claimed, in the "Claimed names" section of pod settings: the account's IGN, a "Link name" action, and the plain refusal when no account has that handle. It does what a personal link does when it is used, so the name becomes claimed and the account joins the pod.

## Mode

Operate. One field, one action, one line of answer, among the owner's other rows.

## Audience

The pod's owner, who knows the handles of the people at the table.

## Job

Claim a roster name for the person behind it without making and sending a personal link.

## Proof

The API path was checked end to end against the new server: a name linked by IGN, joined the pod as a member, and reported the handle and level on the standings and the player's page. The row itself was not placed in the settings page, because another session holds that file; the component is ready to drop in under the "Not claimed yet." line.

## Constraints

- The field and the action sit in one wrapped row, 44px on phones and 40px from md, like the settings page's other row actions.
- Refusals are plain: a 2px Error Ink box under the row, with the API's words, such as "No account has that IGN yet."
- The row is only shown while nobody has claimed the name; a claimed name keeps its "Unlink name" action.
- The IGN's rules are checked before the request, with the same helper as sign-up.

## Direction

The High-Score Cabinet's back room: the same field, caption and outline action as the rest of pod settings.

## Open decisions

None. The owner asked for the IGN as an alternative to a personal link.

## Direction contract

**THESIS:** A quiet row under a free name: type the handle, press link, and the name is claimed.

**OWN-WORLD:** Row Rule borders, 44px fields, a 13px uppercase caption, an outline action, Error Ink for a refusal.

**STORY:** The owner reads "Not claimed yet.", types the handle they know, and the row becomes a claimed name with its account behind it.

**FIRST VIEWPORT:** Under the roster name and its "Not claimed yet." line: "Link by IGN", the field, the action.

**FORM:** Extension of pod settings; no roll.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
