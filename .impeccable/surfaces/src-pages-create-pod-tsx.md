---
version: 1
slug: "src-pages-create-pod-tsx"
primary_target: "src/pages/create-pod.tsx"
related_targets: ["src/lib/create-draft.ts","src/lib/owner-key.ts","src/components/pod-name-field.tsx","src/pages/pod-page.tsx","shared/pod-name.ts","shared/api.ts"]
---

---
version: 1
slug: "src-pages-create-pod-tsx"
primary_target: "src/pages/create-pod.tsx"
related_targets: ["src/lib/create-draft.ts","src/lib/owner-key.ts","src/components/pod-name-field.tsx","src/pages/pod-page.tsx","shared/pod-name.ts","shared/api.ts"]
---

# MTGPod · create a pod

## Scope

The three-step create flow in one 768px column: the pod's name, tagline and privacy, its roster, then the pod's invite link. The name is asked for in `PodNameField` (`src/components/pod-name-field.tsx`), which the pod settings use too: two boxes on one line, the pod's name and a short pod ID with a `#` between them, which together are the pod's name `DisplayName#HashtagName` and its address. The last step shows the one link the creator sends to the people they play with; the creator's own owner link is kept by the browser and is copied from the pod's settings.

## Mode

Operate. Each step is one short form, and nothing on the page explains a rule until the rule is broken.

## Audience

A player making a pod for their playgroup, often on a phone, with no account.

## Job

Take a name, a tagline, a privacy choice and a roster with the creator's own name marked, then hand over the invite link to send on.

## Proof

Walked in a real browser at 1440 and 390 pixels on 20 December 2026, with a pod made for the check and removed afterwards. Step one shows the two boxes under their own labels with the placeholders True Magic International and TMI, the `#` between them, and nothing else until a rule is broken; a typed name that follows the rules is answered with the Free tag under the boxes, and the `#` opens the address the two halves make. Step two adds three names, and Claim on the first turns it to Me in the gold frame of a chosen option while Claim on another moves the mark. Step three shows the invite link in the one Cream Ink box, with Copy link and Go to my pod; both keys were found in the browser's storage and the Back trap, the confirmation checkbox and the warning paragraphs were gone. Go to my pod opened the pod as its owner, with the creator's name carrying the Creator tag. The same invite link opened with the owner key removed showed the recording strip, a Claim button beside each open name and none beside the creator's; Claim without an account led to Create an account and returned to "Alex is yours." with a You tag beside the name.

## Constraints

- A pod's name is `DisplayName#HashtagName`: letters, digits, hyphens and underscores around one `#`, at most 60 characters before it and 20 after, and a typed space is kept as an underscore. The rules live in `shared/pod-name.ts`, which the API uses too; the field names a half's problem in that half's own words.
- No two pods share a name, ignoring case. The form asks `GET /api/pod-name` as the visitor types, and the API still refuses a taken name with a 409 when the pod is created.
- The creator may claim one roster name as their own (`claimedPlayerIndex` in the create request); the table keeps it to one name in a pod.
- Both keys are written to the browser's localStorage as soon as the pod is made, and the creation is kept in the tab's sessionStorage until the pod is opened, so a visitor who leaves early finds the link again.
- Neither key is printed anywhere but the invite link's own field, and neither is put in a URL path, a query string or an API response other than the one that made it.
- No sideways scrolling at 390 or 768 pixels.

## Direction

The High-Score Cabinet's front door: a numbered sequence of short forms, the last one holding the pod's invite link.

## Open decisions

"Copy owner link" became "Invite link" on 19 December 2026 while it still copied the owner link; on 20 December 2026 the invite link became a link of its own (`inviteToken`), sent to the whole pod and able to record and claim but never to own the pod, at the owner's request. The commander picker, the Up and Down actions, the three explanatory sentences, the confirmation checkbox and the Back trap were removed from the flow on the same day. A pod's name is still shown as it is kept, with the underscores a typed space became; showing that half with its spaces again is left for the owner to decide. Pods made before the change have no invite link until their owner makes one from the settings.

## Direction contract

**THESIS:** Making a pod is three short steps, and the third hands over the one link the pod's people share.

**OWN-WORLD:** Cabinet black, 2px Row Rules, one Cream Ink highlight around the invite link, Action Red only on each step's confirming button, square fields and checkboxes, helper sentences in Hint cards rather than on the page.

**STORY:** The visitor names the pod, chooses who sees its games, types the roster and claims their own name, then copies the invite link, sends it on and opens the pod.

**FIRST VIEWPORT:** The heading, the numbered step strip between rules, and the first step's two boxes.

**FORM:** Extension of the established screens; no roll.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
