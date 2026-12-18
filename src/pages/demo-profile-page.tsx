import { Link, useParams } from "react-router";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { PublicProfileView } from "@/components/public-profile-view";
import { RestrictedProfileScreen } from "@/components/restricted-profile";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { MissingScreen } from "@/components/status-panels";
import { Button } from "@/components/ui/button";
import { demoProfileIsOpen, demoPublicProfile } from "@/lib/demo-profile";
import { accentStyle } from "@/lib/pod-skin";
import { useDocumentTitle } from "@/lib/use-document-title";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { titleForAccount } from "@shared/account-name";

const NAV_LINK = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft hover:text-foreground";
const PROFILE_ACCENT = "gold";

/**
 * A demo account's public profile at `/demo/u/:displayName/:hashtag`, built
 * from the sample games. It asks the API for nothing, like the rest of the demo.
 */
export function DemoProfilePage() {
  const params = useParams<{ displayName: string; hashtag: string }>();
  const profile = demoPublicProfile(params.displayName ?? "", params.hashtag ?? "");
  const reducedMotion = useReducedMotion();

  useDocumentTitle(profile ? `${profile.identity.displayName} · demo · MTGPod` : "Demo player · MTGPod");

  if (!profile) {
    return (
      <MissingScreen title="No demo player at this address" account={false}>
        <p>
          The demo pod has five claimed names, each with a profile. Check the display name and the hashtag name in the
          address, or open the demo pod to reach them from its standings.
        </p>
        <p>
          <Link to="/demo" className="underline underline-offset-4 hover:text-foreground">
            Open the demo pod
          </Link>{" "}
          to start again.
        </p>
      </MissingScreen>
    );
  }

  // A sample account keeps its profile to the players in its pods, and nobody is signed in to the demo.
  if (!demoProfileIsOpen(params.displayName ?? "", params.hashtag ?? "")) {
    return (
      <RestrictedProfileScreen
        signedOut={false}
        account={false}
        actions={
          <Button variant="pixel" size="lg" className="h-11 px-4 md:h-10" asChild>
            <Link to="/demo">Open the demo pod</Link>
          </Button>
        }
      >
        <p>
          {profile.identity.displayName} keeps this profile to the players in the demo pod. The demo never signs
          anyone in, so it stays closed here.
        </p>
      </RestrictedProfileScreen>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground" style={accentStyle(PROFILE_ACCENT)}>
      <SiteHeader
        account={false}
        nav={
          <>
            <Link to="/demo#standings" className={NAV_LINK}>
              Leaderboard
            </Link>
            <Link to="/demo#games" className={NAV_LINK}>
              Games
            </Link>
            <Link to="/demo#trophies" className={NAV_LINK}>
              Trophies
            </Link>
          </>
        }
        action={
          <Button variant="pixel-outline" size="lg" className="h-11 px-3 md:h-10" asChild>
            <Link to="/demo">Open the demo pod</Link>
          </Button>
        }
      />

      <main id="content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 md:px-6 md:py-12">
        <Breadcrumbs
          items={[
            { label: "Home", to: "/" },
            { label: titleForAccount(profile.identity.displayName, profile.identity.hashtag) },
          ]}
          className="mb-4"
        />
        <PublicProfileView profile={profile} animate={!reducedMotion} />
      </main>

      <SiteFooter>
        <p>
          Sample data: {profile.identity.displayName}&rsquo;s demo profile, worked out from the made-up pod&rsquo;s
          games. Nothing here is saved.
        </p>
      </SiteFooter>
    </div>
  );
}
