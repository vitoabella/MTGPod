/**
 * A loaded account profile: the player card with the account's games, wins
 * and trophies over every pod beside it, and one row for each pod it has a
 * name in. It is the body both the public profile page and the demo's copy
 * draw.
 */
import { PlayerCard, cardScaleFor } from "@/components/player-card";
import { LevelTag } from "@/components/level-tag";
import { AccountPodRow, AccountTotals } from "@/components/account-profile";
import { SectionHeading } from "@/components/section-heading";
import { publicProfilePlayerCard } from "@/lib/player-card-view";
import type { PublicProfile } from "@shared/public-profile";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";

export function PublicProfileView({
  profile,
  animate = true,
}: {
  profile: PublicProfile;
  /** False under reduced motion, which stops the banners' figures. */
  animate?: boolean;
}) {
  const { identity, progress, totals, pods, podsShown, extendedStats } = profile;
  const count = `${pods.length} ${pods.length === 1 ? "pod" : "pods"}`;

  return (
    <>
      <p className={LABEL}>Player</p>
      <div className="mt-1 flex flex-wrap items-end gap-x-4 gap-y-2">
        <h1 className="font-display text-4xl leading-none break-words md:text-6xl">{identity.displayName}</h1>
        <LevelTag progress={progress} className="mb-1" />
      </div>

      {/* The quick figures stand beside the card, as they do on My profile; each pod's own record follows under Pods. */}
      {extendedStats ? (
        <div className="mt-6 grid items-start gap-6 md:grid-cols-[20.5rem_minmax(0,1fr)] lg:gap-10">
          <section aria-label="Player card" className="mx-auto w-full min-w-0 max-w-82">
            <PlayerCard view={publicProfilePlayerCard(profile)} scale={cardScaleFor(324)} className="mx-auto" />
          </section>
          <section aria-label="Games, wins and trophies over every pod" className="min-w-0">
            <AccountTotals totals={totals} trophies={progress.trophies} showRate={false} />
          </section>
        </div>
      ) : (
        // The account keeps its extended stats from this visitor, so the card stands alone.
        <section aria-label="Player card" className="mt-6">
          <div className="mx-auto w-full max-w-82">
            <PlayerCard view={publicProfilePlayerCard(profile)} scale={cardScaleFor(324)} className="mx-auto" />
          </div>
        </section>
      )}

      {/* The account may keep its pods from this visitor; the account itself always sees them. */}
      {podsShown ? (
        <section aria-labelledby="public-pods-heading" className="mt-10">
          <SectionHeading id="public-pods-heading" actions={<span className="text-[15px] text-ink-soft">{count}</span>}>
            Pods
          </SectionHeading>

          {pods.length === 0 ? (
            <p className="mt-4 border-2 border-border p-5 text-[15px] text-ink-soft">
              This account has not claimed a roster name in a pod yet.
            </p>
          ) : (
            <ul aria-label="Pods this account has a name in" className="mt-4 border-t-2 border-foreground">
              {pods.map((entry) => (
                <AccountPodRow key={entry.pod.slug} entry={entry} animate={animate} />
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </>
  );
}
