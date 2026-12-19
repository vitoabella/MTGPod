import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";

import type { LeaderboardResponse, MeResponse } from "@shared/api";
import { podTierByNumber, podTierFor, type PodTier } from "@shared/pod-tier";

import { ClimbScreen } from "@/components/awards/climb-screen";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Hint } from "@/components/hint";
import { SeasonStrip } from "@/components/season-strip";
import { PodBoard, TierRail } from "@/components/pod-board";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { ErrorPanel, LoadingPanel } from "@/components/status-panels";
import { YourPodStrip } from "@/components/your-pod-strip";
import { api, messageForError } from "@/lib/api";
import { ACCENT_BORDER, accentStyle } from "@/lib/pod-skin";
import { currentSeasonLook } from "@/lib/season-look";
import { useSite } from "@/lib/site";
import { useSession } from "@/lib/auth-client";
import { movementMarkText, readBoardMovement, type BoardMovement } from "@/lib/board-movement";
import {
  LEADERBOARD_MIN_GAMES,
  PODS_BOARD_NAME,
  TIER_HINT,
  boardCaption,
  leaderboardEmptyNote,
  leaderboardScopeLabel,
  podsInTier,
  podsOffTheBoard,
  tierCounts,
  yourRankedPod,
  type LeaderboardScope,
} from "@/lib/leaderboard-view";
import { playTap } from "@/lib/sound";
import { useDocumentTitle } from "@/lib/use-document-title";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";

const SCOPE_BUTTON =
  "min-h-11 border-2 px-3 text-[13px] font-bold uppercase tracking-[0.06em] md:min-h-10";

/** How the board is cut: every tier, one tier chosen on the rail, or the tier of the account's own pod. */
type TierChoice = "auto" | "all" | number;

/**
 * The board of pods. It is public at `/leaderboard`, where a visitor arrives
 * from the top bar, and it is what an account sees at home, so it asks no more
 * than the board itself of either: the trail back to the front door is drawn
 * only for a visitor, because for an account this page is home.
 *
 * The board is a ladder of tiers. A visitor reads every tier at once or picks
 * one from the rail; an account's board opens on the tier of its own pod. When
 * the pod page hands over a climb, the board plays it first and then shows
 * the pod's row, marked, in its new place.
 */
export function LeaderboardPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const reduced = useReducedMotion();

  // The climb is handed over in the location's state and read once, on arrival.
  const [climb, setClimb] = useState<BoardMovement | null>(() => readBoardMovement(location.state));
  const [mark] = useState<{ slug: string; text: string } | null>(() => {
    const handed = readBoardMovement(location.state);
    return handed ? { slug: handed.slug, text: movementMarkText(handed) } : null;
  });

  const [scope, setScope] = useState<LeaderboardScope>(() => climb?.scope ?? "all");
  const [tierChoice, setTierChoice] = useState<TierChoice>(() => (climb ? "all" : "auto"));
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [response, setResponse] = useState<LeaderboardResponse | null>(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  const { data: session, isPending } = useSession();
  // The look of the season that is running, when the administrator gave it one.
  const { site } = useSite();
  const look = currentSeasonLook(site.seasons);
  const signedIn = !isPending && Boolean(session?.user);
  const home = isPending || Boolean(session?.user);
  const [me, setMe] = useState<MeResponse | null>(null);
  const [meStatus, setMeStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");

  useDocumentTitle(`${PODS_BOARD_NAME} · MTGPod`);

  // The climb belongs to this arrival alone: the history entry drops it, so
  // coming back here does not play it again.
  useEffect(() => {
    if (!climb) return;
    navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
  }, [climb, navigate, location.pathname, location.search]);

  useEffect(() => {
    const controller = new AbortController();
    setStatus("loading");
    setError("");

    (async () => {
      try {
        const result = await api.getLeaderboard(scope, controller.signal);
        if (controller.signal.aborted) return;
        setResponse(result);
        setStatus("ready");
      } catch (requestError) {
        if (controller.signal.aborted) return;
        setError(messageForError(requestError));
        setStatus("error");
      }
    })();

    return () => controller.abort();
  }, [scope, reload]);

  // An account's pods come from its profile; a visitor has none to lead the board.
  useEffect(() => {
    if (!signedIn) {
      setMe(null);
      setMeStatus("idle");
      return;
    }
    const controller = new AbortController();
    setMeStatus("loading");
    (async () => {
      try {
        const result = await api.getMe(controller.signal);
        if (controller.signal.aborted) return;
        setMe(result);
        setMeStatus("ready");
      } catch {
        if (controller.signal.aborted) return;
        setMeStatus("error");
      }
    })();
    return () => controller.abort();
  }, [signedIn, reload]);

  const seasonText = leaderboardScopeLabel(scope, response?.seasonId ?? null, site.seasons);
  const pods = useMemo(() => response?.pods ?? [], [response]);

  const yourSlugs = useMemo(() => (me?.pods ?? []).map((membership) => membership.pod.slug), [me]);
  const yourSlugSet = useMemo(() => new Set(yourSlugs), [yourSlugs]);
  const yourEntry = useMemo(() => yourRankedPod(pods, yourSlugs), [pods, yourSlugs]);
  const yourTier = yourEntry ? podTierFor(yourEntry.points).tier : null;
  const offTheBoard = useMemo(
    () => podsOffTheBoard(me?.pods ?? [], new Set(pods.map((entry) => entry.pod.slug))),
    [me, pods],
  );

  const counts = useMemo(() => tierCounts(pods), [pods]);
  const presentTiers = useMemo(() => new Set(counts.map(({ tier }) => tier.tier)), [counts]);

  // "auto" follows the account's own pod, and every tier when it has none on the
  // board. A tier that is not on the board in this scope falls back the same way.
  const activeTier: number | null =
    tierChoice === "all"
      ? null
      : tierChoice === "auto"
        ? yourTier
        : presentTiers.has(tierChoice)
          ? tierChoice
          : yourTier;
  const activeTierInfo: PodTier | null = activeTier === null ? null : podTierByNumber(activeTier);
  const visible = activeTier === null ? pods : podsInTier(pods, activeTier);

  const waitingForPod = signedIn && meStatus === "loading";
  const loading = status === "loading" || waitingForPod;

  const handleClimbDone = useCallback(() => {
    const slug = climb?.slug;
    setClimb(null);
    if (!slug) return;
    window.requestAnimationFrame(() => {
      const links = Array.from(document.querySelectorAll<HTMLElement>(`[data-pod-link="${CSS.escape(slug)}"]`));
      const link = links.find((element) => element.getClientRects().length > 0) ?? links[0];
      link?.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
      link?.focus({ preventScroll: true });
    });
  }, [climb, reduced]);

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground" style={accentStyle(look?.accent ?? "gold")}>
      <SiteHeader demo />
      {/* While the running season has a look, the board wears its scene above its title and its color scheme in its accents. */}
      {look ? <SeasonStrip scene={look.scene} /> : null}

      <main id="content" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 md:px-6 md:py-12">
        {home ? null : (
          <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: PODS_BOARD_NAME }]} className="mb-4" />
        )}
        <h1 className="font-display text-4xl leading-none md:text-6xl">{PODS_BOARD_NAME}</h1>
        <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-ink-soft">
          Pods ranked by their trophy points across every game and season, in tiers that follow those points. A
          pod&rsquo;s points come from its own trophies and from the trophies its players earned in that pod; a
          player&rsquo;s trophies from other pods never count.
        </p>

        <div className="mt-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-3 border-y-2 border-foreground py-3">
          <div>
            <p className={LABEL}>Scope</p>
            <div role="group" aria-label="Board scope" className="mt-1.5 flex flex-wrap gap-2">
              {(["all", "season"] as const).map((option) => {
                const selected = scope === option;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      if (selected) return;
                      playTap();
                      setScope(option);
                    }}
                    className={cn(
                      SCOPE_BUTTON,
                      selected
                        ? cn(ACCENT_BORDER, "bg-[var(--pod-accent-soft)] text-foreground")
                        : "border-border text-ink-soft hover:border-foreground hover:text-foreground",
                    )}
                  >
                    {option === "all" ? "All time" : "This season"}
                  </button>
                );
              })}
            </div>
          </div>
          <p className="text-[15px] text-ink-soft">{seasonText}</p>
        </div>

        {signedIn && me ? (
          <YourPodStrip entry={yourEntry} board={pods} hiddenNames={offTheBoard.hidden} unrankedNames={offTheBoard.notYet} />
        ) : null}

        {pods.length > 0 ? (
          <div className="mt-6">
            <p className={LABEL}>
              <span className="inline-flex items-center gap-1.5">
                Tier
                <Hint label="How the tiers work">{TIER_HINT}</Hint>
              </span>
            </p>
            <TierRail
              counts={counts}
              total={pods.length}
              active={activeTier}
              yourTier={yourTier}
              onChoose={(choice) => {
                playTap();
                setTierChoice(choice === "mine" ? "auto" : choice);
              }}
            />
          </div>
        ) : null}

        {/* An empty board states the floor in its own panel, so the note steps aside for it. */}
        {status === "ready" && pods.length === 0 ? null : (
          <p className="mt-4 text-[13px] leading-relaxed text-ink-faint">
            Only pods with at least {LEADERBOARD_MIN_GAMES} recorded games are listed.
          </p>
        )}

        {loading ? (
          <div className="mt-5">
            <LoadingPanel
              label={status === "loading" ? "Reading the board" : "Finding your pod"}
              note={status === "loading" ? "Adding up every pod's trophies." : "Reading the pods of your account."}
            />
          </div>
        ) : status === "error" ? (
          <div className="mt-5">
            <ErrorPanel
              title="The board did not load"
              message={error}
              onRetry={() => setReload((current) => current + 1)}
            />
          </div>
        ) : pods.length === 0 ? (
          <div className="mt-5 border-2 border-border p-5">
            <h2 className="font-display text-2xl leading-none md:text-3xl">No pods on the board yet</h2>
            <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-ink-soft">{leaderboardEmptyNote(scope)}</p>
          </div>
        ) : (
          <PodBoard
            pods={visible}
            board={pods}
            tier={activeTierInfo}
            caption={boardCaption(seasonText, activeTierInfo)}
            yourSlugs={yourSlugSet}
            mark={mark}
          />
        )}
      </main>

      <SiteFooter>
        <p>
          MTGPod · Pods with {LEADERBOARD_MIN_GAMES} games or more, ranked by their trophy points.{" "}
          <Link to="/create" className="underline underline-offset-4 hover:text-foreground">
            Create a pod
          </Link>
          .
        </p>
      </SiteFooter>

      {climb ? (
        <ClimbScreen
          movement={climb}
          board={status === "ready" ? pods : status === "error" ? [] : null}
          onDone={handleClimbDone}
        />
      ) : null}
    </div>
  );
}
