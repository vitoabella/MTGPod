import { useState } from "react";
import { Link } from "react-router";

import type { TrophyAwardEvent } from "@shared/api";
import { TROPHIES, type TrophyDefinition } from "@shared/trophies";

import { AwardScreen } from "@/components/awards/award-screen";
import { TrophyBadge } from "@/components/awards/trophy-badge";
import { Button } from "@/components/ui/button";
import {
  DEV_PLAYERS,
  builtTrophyCount,
  clampGalleryTier,
  groupTrophies,
  playAllAwards,
  previewAward,
} from "@/lib/awards/gallery";
import { formatPoints } from "@/lib/awards/program";
import { useDocumentTitle } from "@/lib/use-document-title";
import { cn } from "@/lib/utils";

const GROUPS = groupTrophies(TROPHIES);
const BUILT_COUNT = builtTrophyCount(TROPHIES);
const DRAFT_COUNT = TROPHIES.length - BUILT_COUNT;

type GalleryCardProps = {
  trophy: TrophyDefinition;
  step: number;
  onStep: (trophyId: string, step: number) => void;
  onPlay: (trophy: TrophyDefinition, step: number) => void;
};

function GalleryCard({ trophy, step, onStep, onPlay }: GalleryCardProps) {
  const tiers = trophy.tiers;
  const chosen = tiers[step];

  return (
    <article className="flex flex-col border-2 border-border bg-card p-4">
      <header>
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <h3 className="font-display text-2xl leading-none md:text-3xl">{trophy.name}</h3>
          <div className="flex flex-wrap items-center gap-1">
            <span className="border-2 border-ink-soft px-2 py-0.5 text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft">
              {trophy.owner === "pod" ? "Pod trophy" : "Player trophy"}
            </span>
            {trophy.secret && (
              <span className="border-2 border-amber px-2 py-0.5 text-[13px] font-bold uppercase tracking-[0.08em] text-amber">
                Secret
              </span>
            )}
            {!trophy.built && (
              <span className="border-2 border-amber px-2 py-0.5 text-[13px] font-bold uppercase tracking-[0.08em] text-amber">
                Not built yet
              </span>
            )}
          </div>
        </div>
        <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{trophy.blurb}</p>
      </header>

      {trophy.built && chosen ? (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
            <div className="flex items-start gap-3">
              <figure className="text-center">
                <TrophyBadge trophyId={trophy.id} tier={step} size={64} />
                <figcaption className="mt-1 text-[13px] font-bold uppercase tracking-[0.08em] text-ink-faint">
                  Chosen
                </figcaption>
              </figure>
              <figure className="text-center">
                <TrophyBadge trophyId={trophy.id} tier={step} size={64} locked />
                <figcaption className="mt-1 text-[13px] font-bold uppercase tracking-[0.08em] text-ink-faint">
                  Locked
                </figcaption>
              </figure>
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink-faint">
                Step {step + 1} of {tiers.length}
              </p>
              <p className="mt-0.5 text-[15px] text-ink-soft">{chosen.label}</p>
              <p className="font-display text-2xl leading-none">
                {formatPoints(chosen.points)}{" "}
                <span className="font-body text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft">
                  points
                </span>
              </p>
            </div>
          </div>

          <div
            role="group"
            aria-label={`Step for ${trophy.name}`}
            className="mt-4 flex flex-wrap gap-2"
          >
            {tiers.map((tier, index) => (
              <button
                key={`${trophy.id}-${index}`}
                type="button"
                aria-pressed={index === step}
                onClick={() => onStep(trophy.id, index)}
                className={cn(
                  "flex min-h-11 items-center gap-2 border-2 px-2 py-1.5 text-left transition-colors md:min-h-10",
                  index === step
                    ? "border-gold bg-gold/10"
                    : "border-border bg-background hover:border-ink-soft",
                )}
              >
                <TrophyBadge trophyId={trophy.id} tier={index} size={28} />
                <span className="block">
                  <span className="block text-[13px] font-bold uppercase tracking-[0.08em] text-foreground">
                    {tier.label}
                  </span>
                  <span className="block font-display text-xl leading-none text-ink-soft">
                    {formatPoints(tier.points)} <span className="font-body text-[13px]">pts</span>
                  </span>
                </span>
              </button>
            ))}
          </div>

          <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-4">
            <p className="text-[13px] text-ink-faint">{trophy.id}</p>
            <Button
              type="button"
              variant="pixel-outline"
              size="lg"
              className="h-11 px-4 md:h-10"
              onClick={() => onPlay(trophy, step)}
            >
              Play award
            </Button>
          </div>
        </>
      ) : (
        <div className="mt-4 border-t-2 border-border pt-3">
          <p className="text-[15px] text-ink-soft">
            This trophy is decided but not built yet, so it has no badge, scene or sound to play.
          </p>
          {tiers.length > 0 && (
            <p className="mt-1 text-[13px] text-ink-faint">
              Planned steps:{" "}
              {tiers.map((tier) => `${tier.label} (${formatPoints(tier.points)})`).join(" · ")}
            </p>
          )}
        </div>
      )}
    </article>
  );
}

/**
 * The developer trophy gallery, at `/dev/trophies`. `App.tsx` registers the
 * route only while `import.meta.env.DEV` is true and loads this file through a
 * dynamic import, so the page is absent from a production build. It is never
 * linked from the site, and it calls no API.
 */
export default function DevTrophyGalleryPage() {
  useDocumentTitle("Trophy gallery · MTGPod (development)");

  const [steps, setSteps] = useState<Record<string, number>>({});
  const [playing, setPlaying] = useState<TrophyAwardEvent[] | null>(null);

  const chooseStep = (trophyId: string, step: number) => {
    setSteps((current) => ({ ...current, [trophyId]: step }));
  };

  const playOne = (trophy: TrophyDefinition, step: number) => {
    setPlaying([previewAward(trophy, step)]);
  };

  const playAll = () => {
    setPlaying(playAllAwards(TROPHIES));
  };

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <main id="content" className="mx-auto w-full max-w-6xl px-4 py-8 md:px-6 md:py-10">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-border pb-3">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-display text-3xl leading-none text-gold">MTGPod</span>
            <span className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft">
              Trophy gallery
            </span>
            <span className="border-2 border-amber px-1.5 py-0.5 text-[13px] font-bold uppercase tracking-[0.08em] text-amber">
              Dev only
            </span>
          </div>
          <Link
            to="/"
            className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft underline underline-offset-4 hover:text-foreground"
          >
            Back to the site
          </Link>
        </header>

        <h1 className="mt-8 font-display text-4xl leading-none md:text-6xl">Trophy gallery</h1>
        <p className="mt-2 max-w-2xl text-base text-ink-soft">
          Every decided trophy, grouped by category, so each award can be checked without earning it.
        </p>

        <section className="mt-6 border-2 border-amber/70 bg-card p-4">
          <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-amber">
            Developer tool, not part of the site
          </p>
          <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-ink-soft">
            This page is built only into the development app and is not linked from anywhere. It
            makes no API calls, and a production build leaves it out completely. Type{" "}
            <span className="text-foreground">/dev/trophies</span> to come back.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="pixel"
              size="lg"
              className="h-11 px-4 md:h-10"
              onClick={playAll}
              disabled={BUILT_COUNT === 0}
            >
              Play all built trophies
            </Button>
            <p className="text-[13px] text-ink-faint">
              {BUILT_COUNT} built
              {DRAFT_COUNT > 0
                ? ` · ${DRAFT_COUNT} still to build`
                : " · every decided trophy is built"}
            </p>
          </div>
        </section>

        {GROUPS.map((group) => (
          <section
            key={group.category}
            className="mt-10"
            aria-labelledby={`gallery-${group.category}`}
          >
            <div className="flex flex-wrap items-end justify-between gap-2 border-b-2 border-border pb-2">
              <h2
                id={`gallery-${group.category}`}
                className="font-display text-3xl leading-none md:text-4xl"
              >
                {group.label}
              </h2>
              <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink-faint">
                {group.trophies.length} {group.trophies.length === 1 ? "trophy" : "trophies"}
              </p>
            </div>
            <div className="mt-4 grid items-stretch gap-4 lg:grid-cols-2">
              {group.trophies.map((trophy) => (
                <GalleryCard
                  key={trophy.id}
                  trophy={trophy}
                  step={clampGalleryTier(steps[trophy.id] ?? 0, trophy.tiers.length)}
                  onStep={chooseStep}
                  onPlay={playOne}
                />
              ))}
            </div>
          </section>
        ))}

        <p className="mt-10 border-t-2 border-border pt-3 text-[13px] text-ink-faint">
          MTGPod's developer trophy gallery. This address is never shown to players.
        </p>
      </main>

      {playing && (
        <AwardScreen
          awards={playing}
          players={DEV_PLAYERS}
          onDone={() => setPlaying(null)}
        />
      )}
    </div>
  );
}
