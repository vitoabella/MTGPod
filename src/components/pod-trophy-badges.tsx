import { TrophyBadgeButton } from "@/components/trophy-badge-button";
import { moreTrophiesCount, moreTrophiesLabel, podTrophyCount } from "@/lib/pod-trophy-badges";
import { showcaseItemFor } from "@/lib/trophy-view";
import type { TrophyRarity, TrophyState } from "@shared/api";
import type { RarestTrophy } from "@shared/stats";

type PodTrophyBadgesProps = {
  /** Up to `LIMITS.rarestTrophies` of the pod's own rarest trophies. */
  rarestTrophies: readonly RarestTrophy[];
  /** Every earned trophy, so a badge can replay the award it shows. */
  awards: readonly TrophyState[];
  /** The pod's rarity counts, for the badge cards. */
  rarity: TrophyRarity;
  onReplay: (state: TrophyState) => void;
};

/** Carries the visitor to the trophy room board and puts keyboard focus there. */
function goToTrophyRoom() {
  const board = document.getElementById("trophies");
  board?.scrollIntoView({ block: "start" });
  document.getElementById("trophy-room")?.focus({ preventScroll: true });
}

/**
 * The pod's three rarest trophies as 32px badges beside its name, followed by
 * one placeholder that counts the pod's other earned trophies and leads to the
 * trophy room. A badge opens the same card the shelf uses and replays its award.
 */
export function PodTrophyBadges({ rarestTrophies, awards, rarity, onReplay }: PodTrophyBadgesProps) {
  const items = rarestTrophies.flatMap((rare) => {
    const state = awards.find(
      (award) => award.owner === "pod" && award.trophyId === rare.trophyId,
    );
    const item = state ? showcaseItemFor(state) : null;
    return item ? [item] : [];
  });

  if (items.length === 0) return null;

  const more = moreTrophiesCount(items.length, podTrophyCount(awards));

  return (
    <ul aria-label="The pod's rarest trophies" className="flex flex-wrap items-center gap-2">
      {items.map((item) => (
        <li key={item.definition.id}>
          <TrophyBadgeButton
            item={item}
            rarity={rarity}
            onActivate={() => onReplay(item.state)}
          />
        </li>
      ))}
      {more > 0 ? (
        <li>
          <button
            type="button"
            onClick={goToTrophyRoom}
            aria-label={moreTrophiesLabel(more)}
            className="flex h-9 w-9 items-center justify-center border-2 border-border bg-background p-0.5 text-[13px] font-bold tracking-[0.02em] text-ink-soft hover:border-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pod-accent)]"
          >
            <span aria-hidden="true">+{more}</span>
          </button>
        </li>
      ) : null}
    </ul>
  );
}
