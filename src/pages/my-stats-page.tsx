import { useEffect, useState } from "react";
import { Link } from "react-router";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { MyStatsView } from "@/components/my-stats-view";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { ErrorPanel, LoadingPanel } from "@/components/status-panels";
import { Button } from "@/components/ui/button";
import { api, messageForError } from "@/lib/api";
import { accentStyle } from "@/lib/pod-skin";
import { useDocumentTitle } from "@/lib/use-document-title";
import type { AccountDeck, MyStatsResponse } from "@shared/api";

/** The account's statistics are dressed in the cabinet's default gold, like the rest of My profile. */
const STATS_ACCENT = "gold";

type Status = "loading" | "ready" | "error";

/** The extended statistics of the signed-in account, at `/me/stats`: where View stats on My profile leads. */
export function MyStatsPage() {
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [stats, setStats] = useState<MyStatsResponse | null>(null);
  const [decks, setDecks] = useState<AccountDeck[]>([]);

  useDocumentTitle("My stats · MTGPod");

  useEffect(() => {
    const controller = new AbortController();
    setStatus("loading");
    setError("");

    (async () => {
      try {
        // The profile's decks name a commander's build, where the account keeps one.
        const [statsResponse, meResponse] = await Promise.all([
          api.getMyStats(controller.signal),
          api.getMe(controller.signal),
        ]);
        if (controller.signal.aborted) return;
        setStats(statsResponse);
        setDecks(meResponse.decks);
        setStatus("ready");
      } catch (caught) {
        if (controller.signal.aborted) return;
        setError(messageForError(caught));
        setStatus("error");
      }
    })();

    return () => controller.abort();
  }, [reload]);

  if (status !== "ready" || !stats) {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground" style={accentStyle(STATS_ACCENT)}>
        <SiteHeader />
        <main id="content" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 md:px-6">
          {status === "error" ? (
            <ErrorPanel
              title="Your statistics did not load"
              message={error}
              onRetry={() => setReload((current) => current + 1)}
            />
          ) : (
            <LoadingPanel label="Loading your statistics" note="Counting every season and every commander, over every pod." />
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground" style={accentStyle(STATS_ACCENT)}>
      <SiteHeader
        action={
          <Button variant="pixel-outline" size="lg" className="h-11 px-3 md:h-10" asChild>
            <Link to="/me">Back to my profile</Link>
          </Button>
        }
      />

      <main id="content" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 md:px-6 md:py-12">
        <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "My profile", to: "/me" }, { label: "Statistics" }]} className="mb-4" />
        <h1 className="font-display text-4xl leading-none md:text-5xl">My statistics</h1>

        <div className="mt-7">
          <MyStatsView stats={stats} decks={decks} />
        </div>
      </main>

      <SiteFooter>
        <p>MTGPod · your record over every pod, season by season and commander by commander.</p>
      </SiteFooter>
    </div>
  );
}
