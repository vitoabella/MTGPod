import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { PublicProfileView } from "@/components/public-profile-view";
import { RestrictedProfileScreen } from "@/components/restricted-profile";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { ErrorPanel, LoadingPanel, MissingScreen } from "@/components/status-panels";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { useSession } from "@/lib/auth-client";
import { accentStyle } from "@/lib/pod-skin";
import { useDocumentTitle } from "@/lib/use-document-title";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { hashtagForDisplay, titleForAccount } from "@shared/account-name";
import type { PublicProfile } from "@shared/public-profile";
import { publicProfilePath } from "@shared/public-profile";

type ProfileStatus = "loading" | "ready" | "missing" | "restricted" | "error";

/** The accent every profile wears: the look the design starts with. */
const PROFILE_ACCENT = "gold";

/**
 * An account's public profile, at `/u/:displayName/:hashtag`: who the account
 * is, its player card and what it has done in every pod it has a name in. It
 * is not attached to any pod and shows nothing only the account may see.
 */
export function PublicProfilePage() {
  const params = useParams<{ displayName: string; hashtag: string }>();
  const displayName = params.displayName ?? "";
  const hashtag = params.hashtag ?? "";
  const { data: session, isPending: sessionPending } = useSession();
  const reducedMotion = useReducedMotion();

  const [status, setStatus] = useState<ProfileStatus>("loading");
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [pageError, setPageError] = useState("");
  const [reload, setReload] = useState(0);

  useDocumentTitle(profile ? `${profile.identity.displayName} · MTGPod` : "Player · MTGPod");

  useEffect(() => {
    if (!displayName || !hashtag) {
      setStatus("missing");
      return;
    }
    const controller = new AbortController();
    setStatus("loading");
    setPageError("");

    (async () => {
      try {
        const response = await api.getPublicProfile(displayName, hashtag, controller.signal);
        if (controller.signal.aborted) return;
        setProfile(response.profile);
        setStatus("ready");
      } catch (error) {
        if (controller.signal.aborted) return;
        if (isApiRequestError(error) && error.code === "not_found") {
          setStatus("missing");
          return;
        }
        // The account keeps this profile from this visitor, who is told so and shown nothing else.
        if (isApiRequestError(error) && error.code === "private_profile") {
          setStatus("restricted");
          return;
        }
        setPageError(messageForError(error));
        setStatus("error");
      }
    })();

    return () => controller.abort();
  }, [displayName, hashtag, reload]);

  if (status === "missing") {
    return (
      <MissingScreen title="No player at this address">
        <p>
          No account is called <span className="break-all text-foreground">{displayName || "that"}</span>
          {hashtag ? (
            <>
              {" "}
              with the hashtag name <span className="break-all text-foreground">{hashtagForDisplay(hashtag)}</span>
            </>
          ) : null}
          . Check the two names you were given, or open the pod the name plays in.
        </p>
        <p>
          <Link to="/" className="underline underline-offset-4 hover:text-foreground">
            Go home
          </Link>{" "}
          to find a pod, or open the demo pod to see how a profile reads.
        </p>
      </MissingScreen>
    );
  }

  if (status === "restricted") {
    return (
      <RestrictedProfileScreen
        signedOut={!sessionPending && !session?.user}
        openAfterSignIn={publicProfilePath(displayName, hashtag)}
      />
    );
  }

  if (status === "loading" || status === "error" || !profile) {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <SiteHeader demo />
        <main id="content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 md:px-6">
          {status === "error" ? (
            <ErrorPanel
              title="This profile did not load"
              message={pageError}
              onRetry={() => setReload((current) => current + 1)}
            />
          ) : (
            <LoadingPanel label="Loading the player" note="Reading every pod this account has a name in." />
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground" style={accentStyle(PROFILE_ACCENT)}>
      <SiteHeader demo />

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
        <p>MTGPod · {profile.identity.displayName}&rsquo;s player card, pods and record.</p>
      </SiteFooter>
    </div>
  );
}
