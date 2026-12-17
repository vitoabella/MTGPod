/**
 * A loaded account profile: the player card, the account's level and title, its
 * record over every pod and one row for each pod it has a name in. It is the
 * body both the public profile page and the demo's copy draw.
 */
import { PlayerCard, cardScaleFor } from "@/components/player-card";
import { LevelTag } from "@/components/level-tag";
import { AccountPodRow, AccountTotals } from "@/components/account-profile";
import { SectionHeading } from "@/components/section-heading";
import { publicProfilePlayerCard } from "@/lib/player-card-view";
import type { PublicProfile } from "@shared/public-profile";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FACT_LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-faint";

export function PublicProfileView({
  profile,
  animate = true,
}: {
  profile: PublicProfile;
  /** False under reduced motion, which stops the banners' figures. */
  animate?: boolean;
}) {
  const { identity, progress, totals, pods } = profile;
  const count = `${pods.length} ${pods.length === 1 ? "pod" : "pods"}`;

  return (
    <>
      <p className={LABEL}>Player</p>
      <div className="mt-1 flex flex-wrap items-end gap-x-4 gap-y-2">
        <h1 className="font-display text-4xl leading-none break-words md:text-6xl">{identity.displayName}</h1>
        <LevelTag progress={progress} className="mb-1" />
      </div>

      <section aria-label="Player card" className="mt-6">
        <div className="mx-auto w-full max-w-82">
          <PlayerCard view={publicProfilePlayerCard(profile)} scale={cardScaleFor(324)} className="mx-auto" />
        </div>
      </section>

      <dl className="mt-5 flex flex-wrap items-baseline gap-x-5 gap-y-1 border-t-2 border-border pt-2 text-[15px] text-ink-soft">
        <div className="flex items-baseline gap-1.5">
          <dt className={FACT_LABEL}>Level</dt>
          <dd className="text-foreground">{progress.level}</dd>
        </div>
        <div className="flex items-baseline gap-1.5">
          <dt className={FACT_LABEL}>Title</dt>
          <dd className="text-foreground">{progress.title}</dd>
        </div>
        <div className="flex items-baseline gap-1.5">
          <dt className={FACT_LABEL}>Experience</dt>
          <dd className="text-foreground">{progress.points.toLocaleString("en-US")}</dd>
        </div>
        <div className="flex items-baseline gap-1.5">
          <dt className={FACT_LABEL}>Next level</dt>
          <dd>
            {progress.toNextLevel} to level {progress.level + 1}
          </dd>
        </div>
      </dl>

      <section aria-labelledby="public-record-heading" className="mt-10">
        <SectionHeading id="public-record-heading" actions={<span className="text-[15px] text-ink-soft">{count}</span>}>
          Every pod
        </SectionHeading>
        <p className="mt-2 text-[15px] text-ink-soft">
          Every game recorded under a name this account has claimed, in every pod.
        </p>
        <AccountTotals totals={totals} trophies={progress.trophies} className="mt-4" />
      </section>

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
    </>
  );
}
