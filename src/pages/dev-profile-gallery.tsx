/**
 * The developer's gallery of My profile: My Decks, the top of the page and the
 * statistics page, each drawn with the same component the page uses and the
 * same sample data. It calls no API and saves nothing: the decks come from the
 * demo pod's sample games, and the add form refuses as a signed-out visitor
 * would.
 */
import { useState } from "react";
import { Link, useSearchParams } from "react-router";

import { Board } from "@/components/board";
import { MyDecks } from "@/components/my-decks";
import { MyStatsView } from "@/components/my-stats-view";
import { ProfileHero } from "@/components/profile-hero";
import { SectionHeading } from "@/components/section-heading";
import { accentStyle } from "@/lib/pod-skin";
import { useDocumentTitle } from "@/lib/use-document-title";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { DEFAULT_PLAYER_CARD, type AccountDeck, type MeResponse, type MyStatsResponse } from "@shared/api";
import { computeAccountPerformance, computePlayerOverview, recordOf } from "@shared/stats";

import { DEMO_GAMES, DEMO_PLAYERS, DEMO_POD, DEMO_TROPHY_DATA } from "@/lib/demo";

const GALLERY_ACCENT = "gold";

/** Sample decks for the demo's Alex: the commanders its games used, named as a player might name them. */
function sampleDecks(profile: MeResponse): AccountDeck[] {
  const played = profile.performance.commanders.map((entry) => entry.commander);
  const others = DEMO_PLAYERS.map((player) => player.commander).filter((card): card is NonNullable<typeof card> => card !== null);
  const commanders = [...played, ...others.filter((card) => !played.some((own) => own.id === card.id))].slice(0, 6);
  const names: Record<string, [string | null, string | null]> = {
    "demo-edgar": ["Vampire dinner", "https://scryfall.com/search?q=commander%3A%22edgar-markov%22"],
    "demo-zur": ["Zur, the answer", null],
    "demo-krenko": ["Krenko goad", "https://www.moxfield.com/"],
    "demo-atraxa": [null, null],
    "demo-meren": ["Meren grind", "https://www.archidekt.com/"],
    "demo-talrand": ["Drakes on a budget", null],
  };
  return commanders.map((commander, index) => {
    const [nickname, link] = names[commander.id] ?? [null, null];
    return { id: `sample-deck-${index}`, nickname, link, commander };
  });
}

/** A profile in the API's shape, built from the demo pod's sample games for its claimed name Alex. */
function sampleProfile(): MeResponse {
  const player = DEMO_PLAYERS.find((entry) => entry.id === "alex") ?? DEMO_PLAYERS[0]!;
  const overview = computePlayerOverview(player, DEMO_PLAYERS, DEMO_GAMES);
  const record = recordOf(overview);
  const progress = player.progress;
  const profile: MeResponse = {
    user: { id: "sample-user", email: "alex@example.com", name: "Alex" },
    identity: { displayName: "Alex", hashtag: "the_Vampire", accountId: "Alex#the_Vampire" },
    experience: progress?.points ?? 0,
    card: player.card ?? DEFAULT_PLAYER_CARD,
    trophies: progress?.trophies ?? 0,
    totals: record,
    performance: computeAccountPerformance(new Set([player.id]), DEMO_GAMES),
    decks: [],
    pods: [{ pod: DEMO_POD, role: "owner", player, players: DEMO_PLAYERS, record, hiddenFromBoard: false }],
    siteAdmin: true,
  };
  return { ...profile, decks: sampleDecks(profile) };
}

/** The statistics page's data for the same sample account. */
function sampleStats(profile: MeResponse): MyStatsResponse {
  const player = profile.pods[0]?.player;
  const awards = DEMO_TROPHY_DATA.response.awards.filter(
    (award) => award.owner === "player" && award.playerId === player?.id,
  );
  return {
    totals: profile.totals,
    performance: profile.performance,
    trophies: awards.length > 0 ? [{ podName: DEMO_POD.name, awards }] : [],
  };
}

const PROFILE = sampleProfile();

export function DevProfileGalleryPage() {
  const reducedMotion = useReducedMotion();
  const [decks, setDecks] = useState<AccountDeck[]>(PROFILE.decks);
  // `?only=decks`, `?only=hero` or `?only=stats` draws one part alone, for a closer look.
  const [params] = useSearchParams();
  const only = params.get("only");
  const onlyDecks = only === "decks";
  const onlyHero = only === "hero";
  useDocumentTitle("My profile · developer gallery · MTGPod");

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground" style={accentStyle(GALLERY_ACCENT)}>
      <main id="content" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 md:px-6 md:py-12">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-border pb-3">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-display text-3xl leading-none text-gold">MTGPod</span>
            <span className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft">My profile</span>
            <span className="border-2 border-amber px-1.5 py-0.5 text-[13px] font-bold uppercase tracking-[0.08em] text-amber">Dev only</span>
          </div>
          <Link
            to="/"
            className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft underline underline-offset-4 hover:text-foreground"
          >
            Back to the site
          </Link>
        </header>

        <h1 className="mt-8 font-display text-4xl leading-none md:text-5xl">My profile</h1>
        <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-ink-soft">
          My Decks, the top of My profile and the statistics page, drawn with sample data from the demo pod by the same
          components the page uses.
        </p>
        <section className="mt-6 border-2 border-amber/70 bg-card p-4">
          <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-amber">Developer tool, not part of the site</p>
          <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-ink-soft">
            Nothing here is saved, and the add-deck form answers as a signed-out visitor would. Type{" "}
            <span className="text-foreground">/dev/profile</span> to come back, with <span className="text-foreground">?only=decks</span>,{" "}
            <span className="text-foreground">?only=hero</span> or <span className="text-foreground">?only=stats</span> to see one part alone.
          </p>
        </section>

        {only === null || onlyDecks ? (
          <section aria-labelledby="gallery-decks-heading" className="mt-10">
            <SectionHeading as="h2" id="gallery-decks-heading">
              My Decks
            </SectionHeading>
            <p className="mt-2 text-[15px] leading-snug text-ink-soft">
              The whole lineup at once, each deck a tile of its commander's art, and the chosen one large at the side.
            </p>
            <div className="mt-6">
              <Board>
                <MyDecks decks={decks} onChange={setDecks} animate={!reducedMotion} />
              </Board>
            </div>
          </section>
        ) : null}

        {only === null || onlyHero ? (
          <section aria-labelledby="gallery-hero-heading" className="mt-14">
            <SectionHeading as="h2" id="gallery-hero-heading">
              The top of My profile
            </SectionHeading>
            <p className="mt-2 text-[15px] leading-snug text-ink-soft">
              The high-score table: all time on top, then each season, then the commanders, in rows.
            </p>
            <ProfileHero className="mt-6" profile={PROFILE} onEdit={() => undefined} />
          </section>
        ) : null}

        {only === null || only === "stats" ? (
          <section aria-labelledby="gallery-stats-heading" className="mt-14">
            <SectionHeading as="h2" id="gallery-stats-heading">
              The statistics page
            </SectionHeading>
            <p className="mt-2 text-[15px] leading-snug text-ink-soft">Where View stats leads: the whole record, by season, by commander, and the trophies on their shelves.</p>
            <div className="mt-6">
              <MyStatsView stats={sampleStats(PROFILE)} decks={PROFILE.decks} />
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}

export default DevProfileGalleryPage;
