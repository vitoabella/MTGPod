---
version: 1
slug: "src-pages-welcome-tsx"
primary_target: "src/pages/welcome.tsx"
related_targets: ["src/components/ign-field.tsx","src/components/ign-gate.tsx","src/lib/auth-client.ts","src/lib/auth-validation.ts"]
---

# MTGPod · choose your IGN

## Scope

The form an account made before IGNS existed is asked to fill in the next time it signs in: a display name, prefilled with the one it already has, and an IGN. It comes before anything else in the account, returns to the page the visitor was on, and leaves sign-out in the account corner. Once chosen it is never asked again.

## Mode

Operate. One short form and one way out, with no navigation to anywhere else in the account.

## Audience

The owner's existing account, and any account made before this screen existed, on a phone or a laptop, usually straight after signing in.

## Job

Give the account its handle, with the same checks as sign-up, and get back to what the visitor was doing.

## Proof

The form at 390, 768 and 1440 pixels with the keyboard, through the shared IGN field's rules and checks. The signed-in state was not reached in the browser because the running API predates this change; the same route was exercised against the new API with a real account.

## Constraints

- The display name and the IGN are the only fields; the email is stated, not editable.
- A taken IGN, or one that breaks the rules, is named beside the field in the same words as sign-up.
- Sign-out stays in the account corner, as on every other screen; the form adds no second one.
- My profile and the claim page sit behind the guard in `src/components/ign-gate.tsx`, so the question is asked once and before anything else in the account.
- The form never sends the visitor to an outside address, and never back to itself.

## Direction

The High-Score Cabinet: one more door on the way into the cabinet, drawn with the same cream-bordered panel as sign-in.

## Open decisions

None. The owner decided the question is asked once, at the next sign-in, and never again.

## Direction contract

**THESIS:** One more step, then the cabinet: two fields, one red button, and a way to sign out.

**OWN-WORLD:** The auth screen's black ground and cream panel; the IGN field's plain rules and its "checking", "free" and "taken" lines.

**STORY:** An account that has been playing for months takes the handle the table will know it by, and carries on to the pod it came from.

**FIRST VIEWPORT:** "One more step", the display heading "Choose your IGN", one sentence about what an IGN is for, then the two fields.

**FORM:** Extension of the auth screen; no roll.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
