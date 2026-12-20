import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";

import { AccountPodRow, AccountTotals } from "@/components/account-profile";
import { PlayerCard, cardScaleFor } from "@/components/player-card";
import { PlayerCardEditor } from "@/components/player-card-editor";
import { PlayerDecksEditor } from "@/components/player-decks-editor";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { SectionHeading } from "@/components/section-heading";
import { ErrorPanel, LoadingPanel } from "@/components/status-panels";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { PROFILE_PODS_ANCHOR } from "@/lib/account-corner-view";
import { rememberAccountCard } from "@/lib/account-summary";
import { authHref } from "@/lib/auth-validation";
import { useSession } from "@/lib/auth-client";
import { playerPagePath } from "@/lib/claim-token";
import { publicProfilePathForPlayer } from "@/lib/player-links";
import { roleLabel } from "@/lib/membership";
import { profilePlayerCard } from "@/lib/player-card-view";
import { accentStyle } from "@/lib/pod-skin";
import { podPath } from "@/lib/pod-view";
import { PROFILE_RECORD_ANCHOR, PROFILE_RECORD_PATH, recordLine } from "@/lib/profile-view";
import { useDocumentTitle } from "@/lib/use-document-title";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import type {
  AccountIdentity,
  MeResponse,
  PlayerCard as PlayerCardData,
  PlayerSummary,
  PodMembership,
  SessionUser,
} from "@shared/api";

type ProfileStatus = "loading" | "ready" | "signedOut" | "error";

/** The accent the player card is previewed in: the look the design starts with. */
const PREVIEW_ACCENT = "gold";

export function ProfilePage() {
  const { data: session, isPending, refetch } = useSession();
  const reducedMotion = useReducedMotion();
  const location = useLocation();
  const [status, setStatus] = useState<ProfileStatus>("loading");
  const [profile, setProfile] = useState<MeResponse | null>(null);
  const [pageError, setPageError] = useState("");
  const [reload, setReload] = useState(0);
  /** True while the card's editor is open. The card stands alone until it is pressed. */
  const [editing, setEditing] = useState(false);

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
        const response = await api.getMe(controller.signal);
        if (controller.signal.aborted) return;
        setProfile(response);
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

  /** My Pods and View stats link to a section of this page; once it has loaded, bring it up under the bar. */
  useEffect(() => {
    if (status !== "ready") return;
    const anchor = [PROFILE_PODS_ANCHOR, PROFILE_RECORD_ANCHOR].find((id) => location.hash === `#${id}`);
    if (!anchor) return;
    document.getElementById(anchor)?.scrollIntoView({
      block: "start",
      behavior: reducedMotion ? "auto" : "smooth",
    });
  }, [status, location.hash, reducedMotion]);

  /**
   * A saved card stands for the account in every pod it has a name in, so
   * each banner takes its new character at once.
   */
  function cardSaved(card: PlayerCardData) {
    setProfile((current) =>
      current
        ? {
            ...current,
            card,
            pods: current.pods.map((membership) => ({
              ...membership,
              player: membership.player ? { ...membership.player, card } : membership.player,
              players: membership.players.map((entry) =>
                entry.id === membership.player?.id ? { ...entry, card } : entry,
              ),
            })),
          }
      : current,
    );
    // The top bar's avatar is the same character, and it changes with the card.
    rememberAccountCard(card);
  }

  /** New names stand for the account at once, and the header's session catches up. */
  function identitySaved(identity: AccountIdentity, user: SessionUser) {
    setProfile((current) => (current ? { ...current, identity, user } : current));
    void refetch();
  }

  /** A claimed name whose decks changed, in its pod's row and in that pod's roster. */
  function decksSaved(podName: string, player: PlayerSummary) {
    setProfile((current) =>
      current
        ? {
            ...current,
            pods: current.pods.map((membership) =>
              membership.pod.name !== podName
                ? membership
                : {
                    ...membership,
                    player: membership.player?.id === player.id ? player : membership.player,
                    players: membership.players.map((entry) => (entry.id === player.id ? player : entry)),
                  },
            ),
          }
        : current,
    );
  }

  if (status === "signedOut") {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <SiteHeader />
        <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6 md:py-12">
          <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "My profile" }]} className="mb-4" />
          <h1 className="font-display text-4xl leading-none md:text-5xl">My profile</h1>
          <div className="mt-5 border-2 border-foreground p-5">
            <h2 className="font-display text-2xl leading-none md:text-3xl">Sign in to see your profile</h2>
            <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-ink-soft">
              An account keeps your player card, the names you have claimed and the pods you belong to. Reading a pod,
              its standings and its statistics needs no account.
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
          <p>MTGPod · Accounts keep a player card, claimed names and pod memberships.</p>
        </SiteFooter>
      </div>
    );
  }

  if (status === "loading" || status === "error" || !profile) {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <SiteHeader />
        <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6">
          {status === "error" ? (
            <ErrorPanel
              title="Your profile did not load"
              message={pageError}
              onRetry={() => setReload((current) => current + 1)}
            />
          ) : (
            <LoadingPanel label="Loading your profile" note="Reading your player card, your pods and your record." />
          )}
        </main>
      </div>
    );
  }

  const name = profile.user.name;

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground" style={accentStyle(PREVIEW_ACCENT)}>
      <SiteHeader />

      <main id="content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 md:px-6 md:py-12">
        <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "My profile" }]} className="mb-4" />
        <h1 className="font-display text-4xl leading-none md:text-5xl">My profile</h1>

        <div className="mt-6">
          {editing ? (
            <PlayerCardEditor
              profile={profile}
              accent={PREVIEW_ACCENT}
              onSaved={cardSaved}
              onIdentitySaved={identitySaved}
              onClose={() => setEditing(false)}
            />
          ) : (
            <div className="grid items-start gap-6 md:grid-cols-[20.5rem_minmax(0,1fr)] lg:gap-10">
              <section aria-label="Your player card" className="mx-auto w-full min-w-0 max-w-82">
                <PlayerCard
                  view={profilePlayerCard(profile)}
                  scale={cardScaleFor(324)}
                  className="mx-auto"
                />
                <div className="mt-4 flex justify-center">
                  <Button
                    variant="pixel-accent"
                    size="lg"
                    className="h-11 px-4 md:h-10"
                    onClick={() => setEditing(true)}
                  >
                    Edit
                  </Button>
                </div>
              </section>

              {/* The quick figures stand beside the card; the record pod by pod is further down. */}
              <section aria-label="Your totals" className="min-w-0">
                <AccountTotals totals={profile.totals} trophies={profile.trophies} showRate={false} />
                <div className="mt-4">
                  <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" asChild>
                    <Link
                      to={PROFILE_RECORD_PATH}
                      onClick={(event) => {
                        // The address is already the record section, so the link changes
                        // nothing: bring the section back up instead.
                        if (event.defaultPrevented || location.hash !== `#${PROFILE_RECORD_ANCHOR}`) return;
                        event.preventDefault();
                        document.getElementById(PROFILE_RECORD_ANCHOR)?.scrollIntoView({
                          block: "start",
                          behavior: reducedMotion ? "auto" : "smooth",
                        });
                      }}
                    >
                      View stats
                    </Link>
                  </Button>
                </div>
              </section>
            </div>
          )}
        </div>

        <section id={PROFILE_PODS_ANCHOR} aria-labelledby="profile-pods-heading" className="mt-10 scroll-mt-4">
          <SectionHeading
            id="profile-pods-heading"
            actions={
              <span className="text-[15px] text-ink-soft">
                {profile.pods.length} {profile.pods.length === 1 ? "pod" : "pods"}
              </span>
            }
          >
            Your pods
          </SectionHeading>

          {profile.pods.length === 0 ? (
            <div className="mt-4 border-2 border-border p-5">
              <h3 className="font-display text-2xl leading-none md:text-3xl">This account is not part of a pod yet</h3>
              <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-ink-soft">
                Open a personal link from a pod to claim your name there, or start a pod of your own. Each pod you join
                shows its banner here, with your character standing in it.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Button variant="pixel" size="lg" className="h-11 px-4 md:h-10" asChild>
                  <Link to="/create">Create a pod</Link>
                </Button>
              </div>
            </div>
          ) : (
            <ul aria-label="Pods this account belongs to" className="mt-4 border-t-2 border-foreground">
              {profile.pods.map((membership) => (
                <ProfilePodRow
                  key={membership.pod.name}
                  membership={membership}
                  animate={!reducedMotion}
                  onDecksChange={(player) => decksSaved(membership.pod.name, player)}
                />
              ))}
            </ul>
          )}
        </section>

        <section
          id={PROFILE_RECORD_ANCHOR}
          aria-labelledby="profile-record-heading"
          className="mt-10 scroll-mt-4"
        >
          <SectionHeading id="profile-record-heading">Your record</SectionHeading>
          <p className="mt-2 text-[15px] text-ink-soft">Every game recorded under a name you have claimed, in every pod.</p>

          {profile.pods.length === 0 ? (
            <p className="mt-4 border-y-2 border-border py-2.5 text-[15px] text-ink-soft">
              No games recorded yet.
            </p>
          ) : (
            <ul aria-label="Your record in each pod" className="mt-4 border-t-2 border-foreground">
              {profile.pods.map((membership) => (
                <li
                  key={membership.pod.name}
                  className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b-2 border-border py-2.5"
                >
                  <Link
                    to={podPath(membership.pod.name)}
                    className="text-base font-bold uppercase tracking-wide hover:underline hover:underline-offset-4"
                  >
                    {membership.pod.name}
                  </Link>
                  <span className="text-[15px] text-ink-soft">
                    {membership.record ? recordLine(membership.record) : "No roster name claimed yet"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      <SiteFooter>
        <p>MTGPod · {name}&rsquo;s player card, pods and record.</p>
      </SiteFooter>
    </div>
  );
}

/** One pod on My profile: its banner, the account's place in it, its claimed name's decks, and a way to open it. */
function ProfilePodRow({
  membership,
  animate,
  onDecksChange,
}: {
  membership: PodMembership;
  animate: boolean;
  /** The claimed name as it stands after one of its decks changed. */
  onDecksChange: (player: PlayerSummary) => void;
}) {
  const { pod, player, role } = membership;
  const podLink = podPath(pod.name);
  const nameHref = player
    ? (publicProfilePathForPlayer(player) ?? playerPagePath(pod.name, player.id))
    : null;

  return (
    <AccountPodRow
      entry={membership}
      animate={animate}
      playerHref={nameHref ? () => nameHref : undefined}
      headingExtra={
        <span className="border border-border px-1.5 py-0.5 text-[13px] font-bold uppercase tracking-[0.06em] text-ink-soft">
          {role ? roleLabel(role) : "No role"}
        </span>
      }
      actions={
        <Button variant="pixel-outline" size="lg" className="h-11 px-3 md:h-10" asChild>
          <Link to={podLink}>Open pod</Link>
        </Button>
      }
    >
      {player ? (
        <PlayerDecksEditor
          className="mt-4 border-t-2 border-border pt-4"
          podName={pod.name}
          player={player}
          onChange={onDecksChange}
        />
      ) : null}
    </AccountPodRow>
  );
}
