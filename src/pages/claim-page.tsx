import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";

import { SiteFooter, SiteHeader } from "@/components/site-header";
import { ErrorPanel, LoadingPanel, MissingScreen } from "@/components/status-panels";
import { Button } from "@/components/ui/button";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { refreshAccountSummary } from "@/lib/account-summary";
import { authHref } from "@/lib/auth-validation";
import { useSession } from "@/lib/auth-client";
import {
  adoptClaimTokenFromLocation,
  claimPagePath,
  forgetClaimToken,
  playerPagePath,
  readClaimToken,
  readClaimTokenForPage,
} from "@/lib/claim-token";
import { podPath } from "@/lib/pod-view";
import { publicProfilePathForPlayer } from "@/lib/player-links";
import { useDocumentTitle } from "@/lib/use-document-title";
import type { ClaimStatusResponse } from "@shared/api";

type ClaimStatus = "noToken" | "loading" | "ready" | "invalid" | "error";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[15px] leading-snug text-destructive";
const PANEL = "border-2 border-foreground p-5";

/** The stored token, or the fragment when storage refused it and it is still in the address. */
function tokenForThisPage(podName: string, playerId: string): string | null {
  const stored = readClaimTokenForPage(podName, playerId);
  if (stored) return stored;
  return typeof window === "undefined" ? null : readClaimToken(window.location.hash);
}

export function ClaimPage() {
  const params = useParams<{ podName: string; playerId: string }>();
  const podName = params.podName ?? "";
  const playerId = params.playerId ?? "";
  const { data: session, isPending: sessionPending } = useSession();

  const [token, setToken] = useState<string | null>(() => tokenForThisPage(podName, playerId));
  const [status, setStatus] = useState<ClaimStatus>(token ? "loading" : "noToken");
  const [pageError, setPageError] = useState("");
  const [claimInfo, setClaimInfo] = useState<ClaimStatusResponse | null>(null);
  const [playerName, setPlayerName] = useState<string | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [claimedNow, setClaimedNow] = useState(false);
  const [reload, setReload] = useState(0);

  useDocumentTitle(playerName ? `Claim ${playerName} · MTGPod` : "Claim a name · MTGPod");

  // A personal link pasted into this tab while the page is open keeps its token too.
  useEffect(() => {
    function adopt() {
      adoptClaimTokenFromLocation();
      setToken(tokenForThisPage(podName, playerId));
      setClaimError(null);
    }
    adopt();
    window.addEventListener("hashchange", adopt);
    return () => window.removeEventListener("hashchange", adopt);
  }, [podName, playerId]);

  useEffect(() => {
    if (!token) {
      setStatus("noToken");
      return;
    }
    const controller = new AbortController();
    setStatus("loading");
    setPageError("");

    (async () => {
      try {
        const response = await api.getClaimStatus(podName, playerId, token, controller.signal);
        if (controller.signal.aborted) return;
        setClaimInfo(response);
        setPlayerName(response.player.name);
        setStatus("ready");
        // A link that has been used is spent; do not keep it in the tab.
        if (response.claimed) forgetClaimToken(podName, playerId);
      } catch (error) {
        if (controller.signal.aborted) return;
        if (isApiRequestError(error) && (error.code === "invalid_claim_link" || error.code === "not_found")) {
          forgetClaimToken(podName, playerId);
          setStatus("invalid");
          return;
        }
        if (isApiRequestError(error) && error.code === "sign_in_required") {
          // The status may be owner-only; the public player page still names the roster entry.
          try {
            const stats = await api.getPlayerStats(podName, playerId, controller.signal);
            if (controller.signal.aborted) return;
            setPlayerName(stats.stats.player.name);
            setStatus("ready");
          } catch {
            if (controller.signal.aborted) return;
            setPageError(messageForError(error));
            setStatus("error");
          }
          return;
        }
        setPageError(messageForError(error));
        setStatus("error");
      }
    })();

    return () => controller.abort();
  }, [token, podName, playerId, reload]);

  async function claimName() {
    if (!token || claiming) return;
    setClaiming(true);
    setClaimError(null);
    try {
      await api.claimPlayer(podName, playerId, token);
      forgetClaimToken(podName, playerId);
      // The top bar's list of the account's pods is read again, as the account now has a name in this pod.
      void refreshAccountSummary();
      setClaimedNow(true);
    } catch (error) {
      if (isApiRequestError(error) && (error.code === "invalid_claim_link" || error.code === "not_found")) {
        forgetClaimToken(podName, playerId);
        setStatus("invalid");
        return;
      }
      setClaimError(messageForError(error));
      if (isApiRequestError(error) && error.code === "conflict") {
        setReload((current) => current + 1);
      }
    } finally {
      setClaiming(false);
    }
  }

  const backToPod = (
    <Button variant="pixel-outline" size="lg" className="h-11 px-3 md:h-10" asChild>
      <Link to={podPath(podName)}>Back to pod</Link>
    </Button>
  );

  if (status === "invalid") {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <SiteHeader action={backToPod} />
        <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6 md:py-12">
          <h1 className="font-display text-4xl leading-none md:text-5xl">This personal link is no longer valid</h1>
          <div className={["mt-5", PANEL].join(" ")}>
            <p className="max-w-prose text-[15px] leading-relaxed text-ink-soft">
              The link may have expired, or the name may have been unlinked. Ask the pod&rsquo;s owner for a new personal
              link, or open the player page to see the roster.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button variant="pixel" size="lg" className="h-11 px-4 md:h-10" asChild>
                <Link to={playerPagePath(podName, playerId)}>Open the player page</Link>
              </Button>
              <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" asChild>
                <Link to={podPath(podName)}>Back to the pod</Link>
              </Button>
            </div>
          </div>
        </main>
        <SiteFooter>
          <p>MTGPod · Personal links are made and unlinked by the pod&rsquo;s owner.</p>
        </SiteFooter>
      </div>
    );
  }

  if (status === "noToken") {
    return (
      <MissingScreen title="No personal link here">
        <p>
          A personal link carries its key after a <span className="text-foreground">#</span>. Open the whole link you were
          given, exactly as it arrived.
        </p>
        <p>
          <Link to={playerPagePath(podName, playerId)} className="underline underline-offset-4 hover:text-foreground">
            Open the player page
          </Link>{" "}
          to see this name on the roster.
        </p>
      </MissingScreen>
    );
  }

  if (status === "loading" || status === "error" || (status === "ready" && sessionPending)) {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <SiteHeader action={backToPod} />
        <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6 md:py-12">
          {status === "error" ? (
            <ErrorPanel
              title="This link did not load"
              message={pageError}
              onRetry={() => setReload((current) => current + 1)}
            />
          ) : (
            <LoadingPanel label="Reading the personal link" note="Checking the name and whether it is still open." />
          )}
        </main>
      </div>
    );
  }

  const signedIn = Boolean(session?.user);
  const claimedByYou = Boolean(claimInfo?.claimedByYou);
  const claimedBySomeoneElse = Boolean(claimInfo?.claimed) && !claimedByYou;
  const displayName = playerName ?? claimInfo?.player.name ?? "this name";
  // A claimed name leads to its account's public profile; an unclaimed one to the pod's page.
  const claimHref = publicProfilePathForPlayer(claimInfo?.player) ?? playerPagePath(podName, playerId);

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <SiteHeader action={backToPod} />

      <main id="content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-6 md:py-12">
        <p className={LABEL}>Personal link</p>
        <h1 className="mt-1 font-display text-4xl leading-none md:text-5xl">Claim {displayName}</h1>
        <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-ink-soft">
          A claimed name connects this roster entry to your account. It does not change the name, and it does not let
          anyone else use this link again.
        </p>

        <div className={["mt-6", PANEL].join(" ")}>
          {claimedNow ? (
            <div className="space-y-3">
              <h2 className="font-display text-2xl leading-none md:text-3xl">This name is yours</h2>
              <p className="text-[15px] leading-relaxed text-ink-soft">
                {displayName} is now linked to your account. Your profile lists the pod, and your character stands in
                its banner.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button variant="pixel" size="lg" className="h-11 px-4 md:h-10" asChild>
                  <Link to="/me">My profile</Link>
                </Button>
                <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" asChild>
                  <Link to={claimHref}>Open {displayName}&rsquo;s page</Link>
                </Button>
              </div>
            </div>
          ) : claimedByYou ? (
            <div className="space-y-3">
              <h2 className="font-display text-2xl leading-none md:text-3xl">You already claimed this name</h2>
              <p className="text-[15px] leading-relaxed text-ink-soft">
                Nothing is left to do. The link is spent, and {displayName} stays connected to your account.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button variant="pixel" size="lg" className="h-11 px-4 md:h-10" asChild>
                  <Link to="/me">My profile</Link>
                </Button>
                <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" asChild>
                  <Link to={claimHref}>Open the player page</Link>
                </Button>
              </div>
            </div>
          ) : claimedBySomeoneElse ? (
            <div className="space-y-3">
              <h2 className="font-display text-2xl leading-none md:text-3xl">Someone else claimed this name</h2>
              <p className="text-[15px] leading-relaxed text-ink-soft">
                {displayName} is already linked to another account. If that is a mistake, ask the pod&rsquo;s owner to
                unlink it and make a new personal link.
              </p>
              <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" asChild>
                <Link to={claimHref}>Open the player page</Link>
              </Button>
            </div>
          ) : !signedIn ? (
            <div className="space-y-3">
              <h2 className="font-display text-2xl leading-none md:text-3xl">Sign in to claim it</h2>
              <p className="text-[15px] leading-relaxed text-ink-soft">
                Sign in, or make an account, and you come straight back to this page. The personal link stays in this
                tab.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button variant="pixel" size="lg" className="h-11 px-4 md:h-10" asChild>
                  <Link to={authHref("signin", claimPagePath(podName, playerId))}>Sign in</Link>
                </Button>
                <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" asChild>
                  <Link to={authHref("signup", claimPagePath(podName, playerId))}>Create an account</Link>
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <h2 className="font-display text-2xl leading-none md:text-3xl">Ready when you are</h2>
              <p className="text-[15px] leading-relaxed text-ink-soft">
                {session?.user ? `Signed in as ${session.user.name}. ` : null}
                Claiming links {displayName} to your account, so the pod can tell you apart from a namesake.
              </p>
              {claimError ? (
                <p role="alert" className={FIELD_ERROR}>
                  {claimError}
                </p>
              ) : null}
              <Button
                variant="pixel"
                size="lg"
                className="h-11 px-4 md:h-10"
                onClick={() => void claimName()}
                disabled={claiming}
              >
                {claiming ? "Claiming…" : `Claim ${displayName}`}
              </Button>
              <p className="text-[13px] leading-snug text-ink-faint">
                Only one account can claim a name. The owner can unlink it later.
              </p>
            </div>
          )}
        </div>

        <p className="mt-6 text-[13px] leading-relaxed text-ink-faint">
          <Link to={claimHref} className="underline underline-offset-4 hover:text-foreground">
            See {displayName} without claiming
          </Link>
          .
        </p>
      </main>

      <SiteFooter>
        <p>MTGPod · A personal link works like a password. Keep it to yourself.</p>
      </SiteFooter>
    </div>
  );
}
