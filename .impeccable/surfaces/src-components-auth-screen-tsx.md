---
version: 1
slug: "src-components-auth-screen-tsx"
primary_target: "src/components/auth-screen.tsx"
related_targets: ["src/components/ign-field.tsx","src/lib/auth-validation.ts","src/pages/sign-up.tsx","src/pages/sign-in.tsx","shared/ign.ts"]
---

# MTGPod · sign in and sign up

## Scope

The two account screens. Sign up asks for a display name, a hashtag name, an email and a password; sign in asks for the email and the password or offers Continue with Google. Google uses the real sign-in when the site has its credentials and the preview when it does not. Both return to the page the visitor came from and never loop back to themselves, and an account that still has to choose its names is sent to that form first.

## Mode

Operate. One short form, the visitor's own words for what is wrong beside the field it belongs to.

## Audience

A player claiming a name, or the pod's owner making an account so the pod cannot be lost. On a phone, often straight from a personal link.

## Job

Make an account in four fields, with the IGN checked before the request leaves the browser, and get back to the claim or the pod without losing the way.

## Proof

The sign-up form at 390, 768 and 1440 pixels, with the IGN's rules, its "checking", "free" and "taken" lines, and the keyboard walking display name, IGN, email, password and submit in order. The taken IGN was checked against the real account table; the request itself could not be completed in the browser because the running API predates this change.

## Constraints

- The word for the account's name is "Display name" everywhere.
- The IGN's rules live in `shared/ign.ts`, which the API also enforces; the form shows the same words.
- A taken IGN is named beside the IGN field, in a 2px Error Ink box, never as a whole-form message.
- The submit is the one Action Red button; the other auth screen is a quiet underlined line.
- The display name and the IGN are never put in a URL or a query string.

## Direction

The High-Score Cabinet: the cabinet's front door, set as one short form in a cream-bordered panel on the black ground.

## Open decisions

None. The IGN's rules, its uniqueness ignoring case and the word "Display name" were chosen by the owner.

## Direction contract

**THESIS:** Signing up is a short form on the cabinet's face: display name, IGN, email, password, and one red button.

**OWN-WORLD:** Cabinet Black ground, a 2px Cream Ink panel, 44px fields, Label captions, Error Ink boxes under the field they belong to.

**STORY:** The visitor names themselves, takes a handle the table will know them by, and returns to the personal link or the pod that brought them.

**FIRST VIEWPORT:** The display heading, one line about what an account keeps, then the four fields in that order.

**FORM:** Extension of the existing auth screen; no roll.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
