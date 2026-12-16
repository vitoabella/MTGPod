import { useEffect, useState } from "react";
import { Link } from "react-router";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { PlayerBanner, bannerOf } from "@/components/player-banner";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { ErrorPanel, LoadingPanel } from "@/components/status-panels";
import { Button } from "@/components/ui/button";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { authHref } from "@/lib/auth-validation";
import { useSession } from "@/lib/auth-client";
import { playerPagePath } from "@/lib/claim-token";
import { roleDescription, roleLabel } from "@/lib/membership";
import { playerAccent } from "@/lib/player-page-view";
import { podSkinOf } from "@/lib/pod-skin";
import { podPath } from "@/lib/pod-view";
import { useDocumentTitle } from "@/lib/use-document-title";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { EMPTY_BANNER, type PodMembership } from "@shared/api";

type ProfileStatus = "loading" | "ready" | "signedOut" | "error";

export function ProfilePage() {
  const { data: session, isPending } = useSession();
  const reducedMotion = useReducedMotion();
  const [status, setStatus] = useState<ProfileStatus>("loading");
  const [pods, setPods] = useState<PodMembership[]>([]);
  const [pageError, setPageError] = useState("");
  const [reload, setReload] = useState(0);

  useDocumentTitle("My profile · MTGPod");

  useEffect(() => {
    if (isPending) return;
    if (!session?.user) {
      setStatus("signedOut");
      return;
    }

    const controller = new AbortController();
    setStatus("loading");
    setPageError("");

    (async () => {
      try {
        const response = await api.getMePods(controller.signal);
        if (controller.signal.aborted) return;
        setPods(response.pods);
        setStatus("ready");
      } catch (error) {
        if (controller.signal.aborted) return;
        if (isApiRequestError(error) && error.code === "sign_in_required") {
          setStatus("signedOut");
          return;
        }
        setPageError(messageForError(error));
        setStatus("error");
      }
    })();

    return () => controller.abort();
  }, [session?.user, isPending, reload]);

  if (status === "signedOut") {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <SiteHeader />
        <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6 md:py-12">
          <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "My profile" }]} className="mb-4" />
          <h1 className="font-display text-4xl leading-none md:text-5xl">My profile</h1>
          <div className="mt-5 border-2 border-foreground p-5">
            <h2 className="font-display text-2xl leading-none md:text-3xl">Sign in to see your pods</h2>
            <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-ink-soft">
              An account keeps the names you have claimed and the pods you belong to. Reading a pod, its standings and
              its statistics needs no account.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button variant="pixel" size="lg" className="h-11 px-4 md:h-10" asChild>
                <Link to={authHref("signin", "/me")}>Sign in</Link>
              </Button>
              <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" asChild>
                <Link to={authHref("signup", "/me")}>Create an account</Link>
              </Button>
            </div>
          </div>
          <p className="mt-4 text-[15px] text-ink-soft">
            Have a personal link from a pod?{" "}
            <span className="text-foreground">Open it first, then sign in there.</span> It brings you back to the claim.
          </p>
        </main>
        <SiteFooter>
          <p>MTGPod · Accounts keep claimed names and pod memberships.</p>
        </SiteFooter>
      </div>
    );
  }

  if (status === "loading" || status === "error") {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <SiteHeader />
        <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6 md:py-12">
          {status === "error" ? (
            <ErrorPanel
              title="Your pods did not load"
              message={pageError}
              onRetry={() => setReload((current) => current + 1)}
            />
          ) : (
            <LoadingPanel label="Loading your profile" note="Reading the pods this account belongs to." />
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <SiteHeader
        action={
          <Button variant="pixel-outline" size="lg" className="h-11 px-3 md:h-10" asChild>
            <Link to="/create">Create a pod</Link>
          </Button>
        }
      />

      <main id="content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 md:px-6 md:py-12">
        <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "My profile" }]} className="mb-4" />
        <h1 className="font-display text-4xl leading-none break-words md:text-6xl">
          {session?.user.name ?? "Your account"}
        </h1>
        <p className="mt-2 text-[15px] text-ink-soft">{session?.user.email}</p>

        <section aria-labelledby="profile-pods-heading" className="mt-8">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 id="profile-pods-heading" className="font-display text-3xl leading-none md:text-4xl">
              Your pods
            </h2>
            <p className="text-[15px] text-ink-soft">
              {pods.length} {pods.length === 1 ? "pod" : "pods"}
            </p>
          </div>

          {pods.length === 0 ? (
            <>
              <PlayerBanner
                banner={EMPTY_BANNER}
                accent="gold"
                animate={!reducedMotion}
                shape="strip"
                name={session?.user.name ?? "Your account"}
                className="mt-4 border-2 border-border"
              />
              <div className="mt-3 border-2 border-border p-5">
                <p className="text-[15px] leading-relaxed text-ink-soft">
                  Your banner is a blank slate until you claim a name. This account is not part of a pod yet. Open a
                  personal link to claim a name, or start a pod of your own.
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Button variant="pixel" size="lg" className="h-11 px-4 md:h-10" asChild>
                    <Link to="/create">Create a pod</Link>
                  </Button>
                  <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" asChild>
                    <Link to="/demo">See the demo pod</Link>
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <ul aria-label="Pods this account belongs to" className="mt-3 border-t-2 border-foreground">
              {pods.map((membership) => (
                <ProfilePodRow key={membership.pod.slug} membership={membership} animate={!reducedMotion} />
              ))}
            </ul>
          )}
        </section>
      </main>

      <SiteFooter>
        <p>MTGPod · {session?.user.name ?? "Your account"}&rsquo;s pods and claimed names.</p>
      </SiteFooter>
    </div>
  );
}

/** One pod on My profile: the banner of the name claimed there, then the pod and the account's place in it. */
function ProfilePodRow({ membership, animate }: { membership: PodMembership; animate: boolean }) {
  const player = membership.player;
  const skin = podSkinOf(membership.pod);
  const playerPage = player ? playerPagePath(membership.pod.slug, player.id) : podPath(membership.pod.slug);

  return (
    <li className="border-b-2 border-border py-4">
      <Link
        to={playerPage}
        aria-label={player ? `Open ${player.name}'s page, where this banner is edited` : `Open ${membership.pod.name}`}
        className="block focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
      >
        <PlayerBanner
          banner={player ? bannerOf(player) : EMPTY_BANNER}
          accent={player ? playerAccent(player, skin) : skin.accent}
          animate={animate}
          shape="strip"
          name={player?.name ?? "This account"}
          className="border-2 border-border"
        />
      </Link>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Link
              to={podPath(membership.pod.slug)}
              className="text-base font-bold uppercase tracking-wide hover:underline hover:underline-offset-4"
            >
              {membership.pod.name}
            </Link>
            <span className="border border-border px-1.5 py-0.5 text-[13px] font-bold uppercase tracking-[0.06em] text-ink-soft">
              {membership.role ? roleLabel(membership.role) : "No role"}
            </span>
            {membership.pod.isPrivate ? (
              <span className="text-[13px] uppercase tracking-[0.06em] text-ink-faint">Private</span>
            ) : null}
          </div>
          <p className="mt-1 text-[15px] text-ink-soft">
            {membership.role
              ? roleDescription(membership.role)
              : "This account claimed a roster name here, without a pod role."}
          </p>
          <p className="mt-1 text-[15px] text-ink-soft">
            {membership.player ? (
              <>
                Claimed name:{" "}
                <Link
                  to={playerPagePath(membership.pod.slug, membership.player.id)}
                  className="font-bold text-foreground underline underline-offset-4"
                >
                  {membership.player.name}
                </Link>
                <span className="text-ink-faint"> · The banner is edited on that page.</span>
              </>
            ) : (
              <span className="text-ink-faint">No roster name claimed yet, so the banner is a blank slate.</span>
            )}
          </p>
        </div>
        <Button variant="pixel-outline" size="lg" className="h-11 px-3 md:h-10" asChild>
          <Link to={podPath(membership.pod.slug)}>Open pod</Link>
        </Button>
      </div>
    </li>
  );
}
