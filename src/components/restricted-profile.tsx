/**
 * The screen for a public profile its account keeps from the visitor: open
 * only to the account itself and to the players in its pods. It says so
 * without showing anything of the profile. A visitor who is not signed in is
 * offered the way in, since a player in one of the pods may open it once
 * signed in.
 */
import type { ReactNode } from "react";
import { Link } from "react-router";

import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { authHref } from "@/lib/auth-validation";
import { useDocumentTitle } from "@/lib/use-document-title";

export function RestrictedProfileScreen({
  signedOut,
  openAfterSignIn,
  account = true,
  children,
  actions,
}: {
  /** True when the visitor is not signed in, who is then offered the way in. */
  signedOut: boolean;
  /** Where to come back to after signing in: this profile's own address. */
  openAfterSignIn?: string;
  /** False on the demo, which must not call the API for a session. */
  account?: boolean;
  /** What else the screen says, such as where the profile was reached from. */
  children?: ReactNode;
  /** The screen's actions, when the page names its own instead of the usual ones. */
  actions?: ReactNode;
}) {
  useDocumentTitle("A private profile · MTGPod");

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <SiteHeader account={account} />
      <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6 md:py-12">
        <h1 className="font-display text-4xl leading-none md:text-5xl">This profile is not open to you</h1>
        <div className="mt-4 max-w-prose space-y-3 text-base leading-relaxed text-ink-soft">
          <p>It is open only to the player it belongs to and to the players in their pods.</p>
          {signedOut ? <p>Signing in opens it for you if you play in one of their pods.</p> : null}
          {children}
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          {actions ??
            (signedOut && openAfterSignIn ? (
              <>
                <Button variant="pixel" size="lg" className="h-11 px-4 md:h-10" asChild>
                  <Link to={authHref("signin", openAfterSignIn)}>Sign in</Link>
                </Button>
                <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" asChild>
                  <Link to="/">Back to home</Link>
                </Button>
              </>
            ) : (
              <Button variant="pixel" size="lg" className="h-11 px-4 md:h-10" asChild>
                <Link to="/">Back to home</Link>
              </Button>
            ))}
        </div>
      </main>
    </div>
  );
}
