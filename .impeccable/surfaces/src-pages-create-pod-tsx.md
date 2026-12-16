---
version: 1
slug: "src-pages-create-pod-tsx"
primary_target: "src/pages/create-pod.tsx"
related_targets: ["src/lib/create-draft.ts","src/lib/owner-key.ts","src/pages/pod-page.tsx"]
---

# MTGPod · create a pod

## Scope

The three-step create flow in one 768px column: the pod's name, tagline and privacy, its roster, then the owner link shown once with the confirmation that saves it. This note covers the flow as it now stands; the only change here is the owner link's copy action, which is called "Invite link".

## Mode

Operate. Each step is one short form, and the last step is a one-way door that the visitor must slow down at.

## Audience

A player making a pod for their playgroup, often on a phone, with no account.

## Job

Take a name, a tagline, a privacy choice and a roster, then hand over the one link that owns the pod and keep the visitor from leaving without it.

## Proof

The flow was walked in an earlier round of this project and its rules are unchanged. The owner link's step was re-read here: the textarea holds the whole link, the copy action now reads "Invite link", and the sentence "This link works like a password" and the "MTGPod · No accounts. A pod belongs to whoever holds its owner link." footer are unchanged.

## Constraints

- The owner link's box is the one Cream Ink highlight on the step; the warning, the shareable pod link and the confirmation sit under Row Rule borders.
- "Go to my pod" stays disabled until "I have saved my pod link" is ticked, and Back is held while the link is unsaved.
- The link is never printed anywhere but its own field, and never put in a URL, a query string or an API response.
- No sideways scrolling at 390 or 768 pixels.

## Direction

The High-Score Cabinet's front door: a numbered sequence of short forms, the last one holding the pod's key.

## Open decisions

"Copy owner link" became "Invite link" at the owner's request, in the same three places as the owner strip and the settings page. The link is still the owner link; the wording that says who holds the pod is unchanged.

## Direction contract

**THESIS:** Making a pod is three short steps, and the third hands over a key that is shown once.

**OWN-WORLD:** Cabinet black, 2px Row Rules, one Cream Ink highlight around the owner link, Action Red only on the step's confirming button, square fields and checkboxes.

**STORY:** The visitor names the pod, chooses who sees its games and types the roster, then copies its link, ticks that it is saved and opens the pod.

**FIRST VIEWPORT:** The heading, the numbered step strip between rules, and the first step's panel.

**FORM:** Extension of the established screens; no roll.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
