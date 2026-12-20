import { useMemo, type CSSProperties, type ReactNode } from "react";

import { PixelPicture, PixelRows } from "@/components/pixel-picture";
import { PixelTooltip } from "@/components/pixel-tooltip";
import { MANA_GLYPHS } from "@/lib/icons/mana-glyphs";
import {
  CARD_ART_COLUMNS,
  CARD_ART_ROWS,
  cardArtColors,
  cardArtScene,
  unclaimedCardArtColors,
} from "@/lib/pixel/card-art";
import { frameStyle, inkOn } from "@/lib/pixel/frame";
import { PALETTE } from "@/lib/pixel/palette";
import { pathOfRects } from "@/lib/pixel/picture";
import { PIXEL } from "@/lib/pixel/scale";
import { coreSymbolMarks } from "@/lib/pixel/set-symbols";
import { pixelIconPaths } from "@/lib/site-icons";
import { sitePixelIconCells, useSite } from "@/lib/site";
import { manaCostLabel, playerCardLabel, statsLabel, trophyLine, type CardSymbol, type PlayerCardView } from "@/lib/player-card-view";
import { cn } from "@/lib/utils";
import type { ManaColor } from "@shared/api";

/** The art is drawn at a whole number of pixels a cell; these are the sizes a card comes in, largest first. */
export const CARD_SCALES = [8, 7, 6, 5] as const;

/** A card's width in CSS pixels at a scale: its art, the window's groove and margin, and the frame's border. */
export function cardWidth(scale: number): number {
  return CARD_ART_COLUMNS * scale + 16;
}

/** A card's height in CSS pixels at a scale: its art and the fixed parts around it, before any flavor text grows the text box. */
export function cardHeight(scale: number): number {
  return CARD_ART_ROWS * scale + 224;
}

/** The largest size of card that fits a box `width` pixels wide. */
export function cardScaleFor(width: number): number {
  for (const scale of CARD_SCALES) {
    if (cardWidth(scale) <= width) return scale;
  }
  return CARD_SCALES[CARD_SCALES.length - 1] ?? 5;
}

/** The largest size of card whose height fits `height` pixels; the smallest size when none does. */
export function cardScaleForHeight(height: number): number {
  for (const scale of CARD_SCALES) {
    if (cardHeight(scale) <= height) return scale;
  }
  return CARD_SCALES[CARD_SCALES.length - 1] ?? 5;
}

/** A disc of whole cells on the cost's 12 by 12 grid: a fill inside a one-cell edge. */
function discRows(fill: string, edge: string): string[][] {
  const rows = Array.from({ length: 12 }, () => new Array<string>(12).fill(""));
  for (let y = 0; y < 12; y += 1) {
    for (let x = 0; x < 12; x += 1) {
      const dx = x + 0.5 - 6;
      const dy = y + 0.5 - 6;
      const distance = dx * dx + dy * dy;
      if (distance <= 4.6 * 4.6 + 0.4 * 4.6) rows[y]![x] = fill;
      else if (distance <= 5.6 * 5.6 + 0.4 * 5.6) rows[y]![x] = edge;
    }
  }
  return rows;
}

const COST_DISC = discRows(PALETTE.cream, PALETTE.ink);

/** The ink of each mana symbol on the disc's cream, where white mana needs a darker ink to be seen. */
const GLYPH_INK_ON_CREAM: Readonly<Record<ManaColor, string>> = {
  W: PALETTE.stone,
  U: PALETTE.manaU,
  B: PALETTE.black,
  R: PALETTE.manaR,
  G: PALETTE.manaG,
};

/** One mana of the cost: the level as a number on a disc, or a color's symbol on one. */
export function CostDisc({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden="true" className="relative inline-flex size-6 shrink-0 items-center justify-center">
      <PixelRows rows={COST_DISC} cacheKey="cost-disc" className="absolute inset-0" />
      <span className="relative">{children}</span>
    </span>
  );
}

/** One colored mana as it is printed on a card: the mana's symbol on a cream disc. */
export function ManaDisc({ color }: { color: ManaColor }) {
  return (
    <CostDisc>
      <ManaGlyph color={color} />
    </CostDisc>
  );
}

function ManaGlyph({ color }: { color: ManaColor }) {
  return (
    <span aria-hidden="true" className="mtg-mana text-2xl" style={{ color: GLYPH_INK_ON_CREAM[color] }}>
      {MANA_GLYPHS[color]}
    </span>
  );
}

/** What the card says of its level: the number in its mana cost. */
const LEVEL_HINT =
  "The number in the cost is your level. It is your profile's level, so it is the same in every pod: you earn a level for every 100 experience points, and every trophy point won by a name you have claimed, in any pod, is a point of experience.";

/** What the card says of its stats: the two numbers at its corner. */
const STATS_HINT =
  "The two numbers are your record: the games you have won over the games you have played, counted under the names you have claimed.";

/** A part of the card that explains itself: it looks like the card, and only the pointer and a focus ring say it can be hovered. */
const HINT_TARGET =
  "cursor-help appearance-none rounded-none border-0 bg-transparent p-0 text-inherit focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";

/** The card's mana cost: the level as generic mana, then the colors it was given. */
export function CardCost({ cost, className }: { cost: PlayerCardView["cost"]; className?: string }) {
  return (
    <span
      role="img"
      aria-label={`Mana cost ${manaCostLabel(cost)}`}
      className={cn("inline-flex shrink-0 flex-wrap items-center justify-end gap-0.5 ml-auto", className)}
    >
      <span aria-hidden="true" className="inline-flex items-center gap-0.5">
        <CostDisc>
          <span
            className={cn("font-display leading-none", cost.generic >= 100 ? "text-xl" : "text-2xl")}
            style={{ color: PALETTE.ink }}
          >
            {cost.generic}
          </span>
        </CostDisc>
        {cost.colors.map((color) => (
          <CostDisc key={color}>
            <ManaGlyph color={color} />
          </CostDisc>
        ))}
      </span>
    </span>
  );
}

/** The expansion symbol at the right of the type bar, or the core set of a name still to be claimed. */
function CardSymbol({ symbol, ink }: { symbol: CardSymbol; ink: string }) {
  const { site } = useSite();

  if (symbol.kind === "core") {
    const marks = coreSymbolMarks(symbol.season);
    const rects = marks.flatMap((row, y) =>
      row.flatMap((mark, x) => (mark === "a" ? [{ x, y, w: 1, h: 1 }] : [])),
    );
    return (
      <PixelPicture columns={marks[0]?.length ?? 0} rows={marks.length} cell={PIXEL} className="shrink-0">
        <path fill={ink} d={pathOfRects(rects)} />
      </PixelPicture>
    );
  }

  // A symbol the site's administrator uploaded stands in for the app's own, stamped in the same ink.
  const uploaded = sitePixelIconCells(site.pixelIcons, `symbol:${symbol.symbol.id}`);
  if (uploaded) {
    return (
      <PixelPicture columns={12} rows={12} cell={PIXEL} className="shrink-0">
        {pixelIconPaths(uploaded, ink).map((path) => (
          <path key={path.color} fill={path.color} d={path.d} />
        ))}
      </PixelPicture>
    );
  }

  return (
    <PixelPicture columns={12} rows={12} cell={PIXEL} className="shrink-0">
      <path fill={ink} d={pathOfRects(symbol.symbol.shapes.flatMap((shape) => shape.rects))} />
    </PixelPicture>
  );
}

type PlayerCardProps = {
  view: PlayerCardView;
  /** CSS pixels per cell of the art. A whole number; see `cardScaleFor`. */
  scale: number;
  /**
   * A quiet line that stands in the text box while a card is being edited
   * and has no flavor text yet. Real cards leave the box empty.
   */
  placeholder?: string;
  className?: string;
};

/**
 * A player card: the front of a Magic card drawn in the cabinet's pixels.
 * The frame follows the card's mana colors, the art holds its character, and
 * the facts around them (title, cost, type, stats and trophies) are the
 * account's own. Nothing on it acts, apart from two explanations: hovering,
 * focusing or tapping the cost or the stats opens a card that says what they
 * mean.
 */
export function PlayerCard({ view, scale, placeholder, className }: PlayerCardProps) {
  // The art depends on the art, the character and the accent alone.
  const artKey = `${view.art}\u0001${view.avatar ? `${view.avatar.body}:${view.avatar.hair}:${view.avatar.skin}` : "-"}\u0001${view.accent}`;
  const art = useMemo(
    () => (view.avatar ? cardArtColors(view.art, view.avatar, view.accent) : unclaimedCardArtColors(view.accent)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [artKey],
  );

  const ink = inkOn(view.frame.mid);
  const bandInk = inkOn(view.frame.dark);
  const stats = view.power === null || view.toughness === null ? "—/—" : `${view.power}/${view.toughness}`;

  return (
    <article
      aria-label={playerCardLabel(view)}
      className={cn("player-card pixel-frame", className)}
      style={{ width: cardWidth(scale), ...frameStyle(view.frame), color: ink }}
    >
      <div className="player-card__name">
        <span className="min-w-24 break-words font-display text-2xl leading-[1.05]" title={view.title}>
          {view.title}
        </span>
        <PixelTooltip label="Level" content={LEVEL_HINT} className="ml-auto" cardClassName="left-auto right-0">
          <button
            type="button"
            aria-label={
              view.cost.generic > 0
                ? `Mana cost ${manaCostLabel(view.cost)}. Its number is your level, ${view.cost.generic}.`
                : `Mana cost ${manaCostLabel(view.cost)}.`
            }
            className={HINT_TARGET}
          >
            <CardCost cost={view.cost} className="ml-0" />
          </button>
        </PixelTooltip>
      </div>

      <div className="pixel-frame__window">
        <span aria-hidden="true" className="pixel-frame__notch" style={{ top: -PIXEL, left: -PIXEL }} />
        <span aria-hidden="true" className="pixel-frame__notch" style={{ top: -PIXEL, right: -PIXEL }} />
        <span aria-hidden="true" className="pixel-frame__notch" style={{ bottom: -PIXEL, left: -PIXEL }} />
        <span aria-hidden="true" className="pixel-frame__notch" style={{ bottom: -PIXEL, right: -PIXEL }} />
        <PixelRows
          rows={art}
          cacheKey={artKey}
          cell={scale}
          label={
            view.avatar
              ? `Art: ${view.title} in the ${cardArtScene(view.art).label}`
              : `Art: ${view.title} as a shadow with a question mark`
          }
        />
      </div>

      <div className="player-card__type">
        <span className="min-w-0 text-[15px] font-bold leading-tight">Creature — {view.subtype}</span>
        <span role="img" aria-label={view.symbol.kind === "core" ? `Set symbol: Season ${view.symbol.season}` : `Set symbol: ${view.symbol.symbol.label}`} className="inline-flex shrink-0">
          <CardSymbol symbol={view.symbol} ink={ink} />
        </span>
      </div>

      <div className="player-card__text" style={{ "--stats-width": `${stats.length * 13 + 24}px` } as CSSProperties}>
        <p className="m-0 text-[15px] leading-snug">
          {view.flavor ?? (placeholder ? <span className="text-[color:var(--card-paper-faint)]">{placeholder}</span> : null)}
          {/* The room the stats take on this last line. */}
          <span aria-hidden="true" className="player-card__reserve" />
        </p>
        <PixelTooltip
          label="Stats"
          content={STATS_HINT}
          className="absolute right-0 bottom-[-14px]"
          cardClassName="left-auto right-0"
        >
          <button type="button" aria-label={statsLabel(view.power, view.toughness)} className={cn("player-card__stats", HINT_TARGET)} style={{ color: ink }}>
            <span aria-hidden="true">{stats}</span>
          </button>
        </PixelTooltip>
      </div>

      <div className="player-card__collector" style={{ color: bandInk }}>
        <span>{trophyLine(view.trophies)}</span>
        {view.accountId ? (
          // The ID itself, once, in small quiet type: it is what someone types
          // to link or find the account. Its casing is kept, so it is not set
          // in the band's uppercase.
          <span className="ml-auto min-w-0 break-all pl-2 text-right font-normal normal-case tracking-normal opacity-80">
            {view.accountId}
          </span>
        ) : null}
      </div>
    </article>
  );
}
