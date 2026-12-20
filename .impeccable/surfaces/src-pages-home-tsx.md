---
version: 1
slug: "src-pages-home-tsx"
primary_target: "src/pages/home.tsx"
related_targets: ["src/pages/leaderboard-page.tsx","src/components/site-header.tsx","src/components/visitor-only.tsx","src/lib/auth-validation.ts","src/lib/owner-key.ts","src/lib/pod-view.ts","shared/pod-name.ts"]
---

# MTGPod · home and the front door

## Scope

The page at `/`. It has two faces, and who is asking decides which one is drawn. A visitor who is not signed in gets the front door: a display headline, one paragraph on what MTGPod keeps, Create a pod as the one Action Red action with "No account needed." beside it, a form that opens a pod (the "Open a pod" bar: the pod's name typed on its own, its address, a link to any of its pages, or an owner link, whose key is kept in this browser before the page changes), a side panel naming the season and offering the demo pod, and the footer. An account that is signed in gets the Pods board (`src/pages/leaderboard-page.tsx`), which is that account's home. While the app is still finding out who is asking, the page shows the top bar and a loading panel and nothing of either face.

## Mode

Persuade for a visitor, who is deciding whether to start a pod. Operate for an account, which arrives on a board it already knows.

## Audience

Visitors: a pod owner or player who has heard of MTGPod and has not made an account, and anyone who has been sent a pod's name or link. Accounts: anyone signed in, for whom home is the board of pods.

## Job

A visitor: understand in one screen what MTGPod keeps, then start a pod, open one by its name or link, or look at the demo. An account: land on the board of pods and go on to a pod.

## Proof

Checked in headless Chrome at 1440, 768 and 390 pixels with the session request answered as signed out, and at 1440 and 390 as a signed-in account, and the bar was driven in a real browser after the pod name rules landed: typing `tmi test # pod` into "Open a pod" (a space for each underscore, in lower case) opened `/tmi_test%23pod`, which loaded the pod under its kept name. Text with no `#`, a name with another mark, or another screen's address is refused with one sentence that says how a pod's name is written. Signed out, `/` shows the headline "Your pod's season, kept on the high-score screen." with the Open a pod form, and its top bar carries Pods, Demo pod and Sign in. Signed in, `/` shows the heading "Pods" with no trail back to a front door, and its top bar carries the sound key, the account's name, My profile and Sign out, and neither Pods nor Demo pod.

## Constraints

- Reading a pod never needs an account, and neither does this page.
- The front door is never shown to an account, not even while the session is still being read.
- The demo pod is offered on the front door and in its top bar to a visitor only.
- A pod's name is `DisplayName#HashtagName` (`shared/pod-name.ts`). The bar accepts it typed with spaces or underscores, in any casing, and the pod's address works in any casing too; a name that breaks a rule never reaches the API.
- The paste form keeps a pasted owner link's key in this browser and never puts it in an address. The pod's own `#` is written `%23` in an address, so it never meets the `#owner=` that starts an owner link's fragment.
- Readable at 390px, 768px and 1440px without sideways scrolling.

## Direction

The High-Score Cabinet's front door: the same 1152px frame as the cabinet's other screens, the display face for the one headline, Action Red for the one action, a 2px rule above the form.

## Open decisions

- An account with nowhere in particular to return to lands here after signing in (`DEFAULT_NEXT` in `src/lib/auth-validation.ts`). Before the site map was split, it landed on My profile; the header's own Sign in link still returns to the page it was pressed on.
- The front door has no address of its own once a visitor has signed in. An account that receives a pod link opens it in the address bar, and the pod page keeps an owner link's key itself; the pods an account belongs to are listed on My profile.
- The bar used to take a pod's link or its random address. At the owner's request a pod's name is its address now, so the bar takes the name on its own first, and a link still works.

## Direction contract

**THESIS:** Home is the front door for a visitor and the board of pods for an account, and the two never see each other's page.

**OWN-WORLD:** Cabinet black, cream ink, Jersey 15 for the headline, Pixelify Sans for reading, Action Red once, 2px rules, no radius.

**STORY:** A visitor reads what is kept, then starts a pod or opens one by its name. An account arrives at the board and goes on to a pod.

**FIRST VIEWPORT:** Signed out: the top bar with Pods, Demo pod, the sound key and Sign in; the headline; the paragraph; Create a pod; the Open a pod form. Signed in: the board of pods.

**FORM:** Extension of the established front door; no roll.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
