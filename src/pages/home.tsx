import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";

import { SiteFooter, SiteHeader } from "@/components/site-header";
import { SeasonStrip } from "@/components/season-strip";
import { LoadingPanel } from "@/components/status-panels";
import { Button } from "@/components/ui/button";
import { useSession } from "@/lib/auth-client";
import { ACCENT_BORDER, ACCENT_TEXT, accentStyle } from "@/lib/pod-skin";
import { saveInviteKey, saveOwnerKey } from "@/lib/owner-key";
import { currentSeasonLook, seasonTitle } from "@/lib/season-look";
import { useSite } from "@/lib/site";
import { cn } from "@/lib/utils";
import { parsePodReference, podPath } from "@/lib/pod-view";
import { useDocumentTitle } from "@/lib/use-document-title";
import { LeaderboardPage } from "@/pages/leaderboard-page";
import { currentSeason } from "@shared/season";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";

/**
 * Home. What stands here depends on who is asking: a visitor who is not signed
 * in gets the front door, which says what MTGPod keeps and opens a pod by its
 * link; an account gets the Pods board, the page its games feed. The front door
 * is never shown to an account, not even for the moment the question takes, so
 * to an account the board is simply what home is.
 */
export function HomePage() {
  const { data: session, isPending } = useSession();

  if (isPending) {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <SiteHeader />
        <main id="content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-6">
          <LoadingPanel label="Opening MTGPod" note="Checking whether you are signed in." />
        </main>
      </div>
    );
  }

  return session?.user ? <LeaderboardPage /> : <FrontDoor />;
}

/** The front door, for a visitor: what MTGPod keeps, a way to start a pod, and a way to open one by its link. */
function FrontDoor() {
  const navigate = useNavigate();
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string | null>(null);
  const season = currentSeason();
  // The look of the season that is running, when the administrator gave it one.
  const { site } = useSite();
  const look = currentSeasonLook(site.seasons);

  useDocumentTitle("MTGPod · Commander games, kept season by season");

  function openPod(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const pod = parsePodReference(reference);
    if (!pod) {
      setError("That does not look like a pod name. Type it as DisplayName#HashtagName, like Vitos_Pod#Best, or paste the pod's link.");
      return;
    }

    // A pasted owner link or invite link carries its key in the fragment; keep it before navigating.
    if (pod.ownerToken) saveOwnerKey(pod.name, pod.ownerToken);
    if (pod.inviteToken) saveInviteKey(pod.name, pod.inviteToken);

    setError(null);
    navigate(podPath(pod.name));
  }

  return (
    <div
      className="flex min-h-dvh flex-col bg-background text-foreground"
      style={accentStyle(look?.accent ?? "gold")}
    >
      <SiteHeader demo />
      {/* While the running season has a look, the front door wears its scene above its title. */}
      {look ? <SeasonStrip scene={look.scene} /> : null }

      <main id="content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 md:px-6 md:py-16">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14">
          <div className="min-w-0">
            <h1 className="max-w-[18ch] font-display text-5xl leading-[0.95] md:text-7xl">
              Your pod&rsquo;s season, kept on the high-score screen.
            </h1>

            <p className="mt-5 max-w-[48ch] text-pretty text-base leading-relaxed text-ink-soft">
              MTGPod remembers your Commander pod&rsquo;s games — who sat down, which commander won, how the game went,
              and the moments worth bringing up again — and keeps its standings, top commanders and pairings season by
              season.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-3">
              <Button variant="pixel" size="lg" className="h-11 px-4 md:h-10" asChild>
                <Link to="/create">Create a pod</Link>
              </Button>
              <p className="text-[15px] text-ink-soft">No account needed.</p>
            </div>

            <form onSubmit={openPod} noValidate className="mt-10 max-w-xl border-t-2 border-foreground pt-6">
              <label htmlFor="pod-reference" className={LABEL}>
                Open a pod
              </label>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                <input
                  id="pod-reference"
                  type="text"
                  value={reference}
                  onChange={(event) => {
                    setReference(event.target.value);
                    setError(null);
                  }}
                  placeholder="Vitos_Pod#Best, or a pod link"
                  autoComplete="off"
                  spellCheck={false}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? "pod-reference-error" : "pod-reference-hint"}
                  className="h-11 min-w-0 flex-1 border-2 border-border bg-card px-2 text-base text-foreground placeholder:text-ink-faint focus-visible:border-foreground md:h-10"
                />
                <Button type="submit" variant="pixel-outline" size="lg" className="h-11 px-5 md:h-10">
                  Open pod
                </Button>
              </div>
              {error ? (
                <p
                  id="pod-reference-error"
                  role="alert"
                  className="mt-2 border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive"
                >
                  {error}
                </p>
              ) : (
                <p id="pod-reference-hint" className="mt-2 text-[13px] leading-snug text-ink-faint">
                  Type the pod&rsquo;s name, like Vitos_Pod#Best, or paste its link. A pasted invite link works too;
                  its key stays in this browser.
                </p>
              )}
            </form>
          </div>

          <aside className="min-w-0">
            {/* With a look for the running season, the panel is framed in its color scheme; without one, as before. */}
            <div className={cn("border-2 p-4", look ? ACCENT_BORDER : "border-foreground")}>
              <h2 className={cn(LABEL, look && ACCENT_TEXT)}>This season</h2>
              <p className="mt-2 font-display text-3xl leading-none">{seasonTitle(season)}</p>
              <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
                Seasons are fixed on the calendar: all of 2026 is Season 0, and from 2027 each one lasts four months,
                January to April, May to August, and September to December. Each one keeps its own standings and its own games. Trophies and
                points are earned from Season 1 on: Season 0 keeps its games and earns nothing from them.
              </p>
            </div>

            <div className="mt-4 border-2 border-border p-4">
              <h2 className={LABEL}>See it before you make one</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">
                The demo pod is a made-up Thursday night with two seasons of games. Nothing there is saved.
              </p>
              <Link
                to="/demo"
                className="mt-3 inline-flex min-h-11 items-center text-[15px] font-bold uppercase tracking-[0.06em] text-ink-soft underline underline-offset-4 hover:text-foreground md:min-h-9"
              >
                Look at the demo pod
              </Link>
            </div>
          </aside>
        </div>
      </main>

      <SiteFooter>
        <p>MTGPod · Commander games, recorded by hand after play, kept season by season.</p>
      </SiteFooter>
    </div>
  );
}
