import { TrophyBadge } from "@/components/awards/trophy-badge";
import { PixelTooltip } from "@/components/pixel-tooltip";
import { rarityText } from "@/lib/pod-record-view";
import { formatTrophyPoints, type TrophyShowcaseItem } from "@/lib/trophy-view";
import type { TrophyRarity } from "@shared/api";

/** The words a badge gives on hover, on focus and to a screen reader. */
export function trophyWords(item: TrophyShowcaseItem, rarity: TrophyRarity): string {
  const parts = [item.definition.name];
  if (item.tierLabel) parts.push(item.tierLabel);
  parts.push(`${formatTrophyPoints(item.points)} points`);
  const held = rarityText(rarity.podsByTrophy[item.definition.id] ?? null, rarity.rankedPods);
  if (held) parts.push(held);
  return parts.join(" · ");
}

/** The square card a badge shows: its name, step, points and how many pods hold it. */
export function TrophyCard({ item, rarity }: { item: TrophyShowcaseItem; rarity: TrophyRarity }) {
  const held = rarityText(rarity.podsByTrophy[item.definition.id] ?? null, rarity.rankedPods);
  return (
    <span className="block">
      <span className="block break-words text-[13px] font-bold uppercase tracking-[0.06em] text-foreground">
        {item.definition.name}
      </span>
      <span className="mt-0.5 block text-ink-soft">
        {item.tierLabel ? `${item.tierLabel} · ` : ""}
        {formatTrophyPoints(item.points)} points
      </span>
      {held ? <span className="mt-0.5 block text-ink-faint">{held}</span> : null}
    </span>
  );
}

type TrophyBadgeButtonProps = {
  item: TrophyShowcaseItem;
  rarity: TrophyRarity;
  /** Pressing it replays the trophy's award. */
  onActivate: () => void;
  /** The badge's width and height: 32px (the pixel) on a player's shelf, 64px on the pod's own. */
  size?: 32 | 64;
};

/**
 * One earned trophy as a pixel badge: 32px on a player's shelf and 64px on the
 * pod's own, each a whole number of pixels a cell. Hover, keyboard focus or a
 * tap opens the same square card; pressing it replays its award. On a touch
 * screen the first tap opens the card and the second plays, exactly as the
 * shelf behaves.
 */
export function TrophyBadgeButton({ item, rarity, onActivate, size = 32 }: TrophyBadgeButtonProps) {
  const words = trophyWords(item, rarity);

  return (
    <PixelTooltip label={words} content={<TrophyCard item={item} rarity={rarity} />}>
      <button
        type="button"
        onClick={onActivate}
        aria-label={`${words}. Play the award again.`}
        className="block p-0.5 hover:outline hover:outline-2 hover:outline-offset-2 hover:outline-[var(--pod-accent)] focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <span aria-hidden="true">
          <TrophyBadge trophyId={item.definition.id} tier={item.state.tier} size={size} />
        </span>
      </button>
    </PixelTooltip>
  );
}
