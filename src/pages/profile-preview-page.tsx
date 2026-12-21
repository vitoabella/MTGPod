/**
 * My profile as a Google sign-in would make it, shown while Google is not
 * connected on the site.
 *
 * The sign-in screen's Google choice sends the visitor here with an account
 * kept for this tab (src/lib/google-preview.ts): the last name as the display
 * name, the first name and a random number as the hashtag name, and a random
 * character on the card. Nothing is saved and the top bar stays signed out;
 * the page says so. It is not the page behind the sign-in guard.
 */
import { useState } from "react";
import { Link, Navigate } from "react-router";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { PlayerCard, cardScaleFor } from "@/components/player-card";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { loadGooglePreview } from "@/lib/google-preview";
import { accountPlayerCard } from "@/lib/player-card-view";
import { accentStyle } from "@/lib/pod-skin";
import { hashtagForDisplay } from "@shared/account-name";
import { useDocumentTitle } from "@/lib/use-document-title";

/** The accent every profile wears: the look the design starts with. */
const PREVIEW_ACCENT = "gold";

export function ProfilePreviewPage() {
  // Read once: the account is made before the page opens and does not change while it is open.
  const [account] = useState(() => loadGooglePreview());

  useDocumentTitle("My profile · MTGPod");

  // A tab that never made a Google preview has nothing to show here.
  if (!account) return <Navigate to="/signin" replace />;

  const { identity, card } = account;
  const view = accountPlayerCard(
    {
      identity,
      displayName: identity.displayName,
      experience: 0,
      card,
      trophies: 0,
      totals: { games: 0, wins: 0, rate: 0 },
    },
    card,
    PREVIEW_ACCENT,
    identity,
  );

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground" style={accentStyle(PREVIEW_ACCENT)}>
      <SiteHeader />

      <main id="content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 md:px-6 md:py-12">
        <Breadcrumbs
          items={[{ label: "Home", to: "/" }, { label: "Sign in", to: "/signin" }, { label: "My profile" }]}
          className="mb-4"
        />
        <h1 className="font-display text-4xl leading-none md:text-5xl">My profile</h1>

        <p className="mt-4 border-2 border-border p-3 text-[15px] leading-relaxed text-ink-soft">
          <span className="font-bold uppercase tracking-[0.06em] text-foreground">Preview.</span> Google sign-in
          is not connected yet, so this account is not saved. Signed in as{" "}
          <span className="text-foreground">{account.fullName}</span>, the display name is{" "}
          <span className="text-foreground">{identity.displayName}</span> and the hashtag name{" "}
          <span className="text-foreground">{hashtagForDisplay(identity.hashtag)}</span>.
        </p>

        <section aria-label="Your player card" className="mt-6">
          <div className="mx-auto w-full max-w-82">
            <PlayerCard view={view} scale={cardScaleFor(324)} className="mx-auto" />
          </div>
        </section>

        <div className="mt-4 flex justify-center">
          <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" asChild>
            <Link to="/signin">Back to sign in</Link>
          </Button>
        </div>
      </main>

      <SiteFooter>
        <p>MTGPod · A preview of a Google sign-in. Nothing is saved.</p>
      </SiteFooter>
    </div>
  );
}
