import { useMemo } from "react";

import { PixelPicture } from "@/components/pixel-picture";
import type { GlyphName } from "@/lib/pixel/glyphs";
import { playerFigureRows } from "@/lib/pixel/face";
import { pathOfRects } from "@/lib/pixel/picture";
import { STAGE_SCALE, sceneColumns } from "@/lib/pixel/scale";
import { STAGE_ROWS, drawStage } from "@/lib/pixel/stage";
import { useElementWidth } from "@/lib/pixel/use-element-width";
import { resolveAccent } from "@/lib/pod-skin";
import { cn } from "@/lib/utils";
import type { BannerScene, PlayerSummary, PodAccent } from "@shared/api";

type PairStageProps = {
  /** The scene the pair stands in: the pod's own. */
  scene: BannerScene;
  /** The two players, left and right. Each stands as the character of their card, or as the blank slate. */
  players: readonly [PlayerSummary, PlayerSummary];
  /** A glyph drawn between the two. */
  emblem?: GlyphName;
  animate?: boolean;
  podAccent: PodAccent;
  className?: string;
  label: string;
};

/** One figure's runs, drawn as a path per color inside the stage. */
function Layer({ layer }: { layer: { shapes: ReturnType<typeof drawStage>["layers"][number]["shapes"] } }) {
  return layer.shapes.map(({ color, rects }) => <path key={color} fill={color} d={pathOfRects(rects)} />);
}

/**
 * The most-paired pair's stage: a corner of the pod's scene with the two
 * players' characters standing side by side, facing each other. Like the
 * banner, it takes only whole cells: four pixels a cell, and as many columns
 * as whole cells fill its box.
 */
export function PairStage({ scene, players, emblem, animate = true, podAccent, className, label }: PairStageProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const columns = sceneColumns(width, STAGE_SCALE);

  const figures = useMemo(
    () => players.map((player) => playerFigureRows(player, resolveAccent(player.accent, podAccent))),
    // The cards and accents name everything the figures hold.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [players[0].card, players[1].card, players[0].accent, players[1].accent, podAccent],
  );
  const drawing = useMemo(
    () => drawStage({ scene, figures, facing: true, emblem, width: columns, height: STAGE_ROWS }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scene, figures, emblem, columns],
  );

  return (
    <div
      ref={ref}
      role="img"
      aria-label={label}
      className={cn("flex w-full justify-center overflow-hidden bg-(--pixel-ink)", className)}
    >
      <PixelPicture columns={drawing.width} rows={drawing.height} cell={STAGE_SCALE}>
        {drawing.background.map(({ color, rects }) => (
          <path key={color} fill={color} d={pathOfRects(rects)} />
        ))}
        {drawing.layers.map((layer, index) => (
          <g key={index} transform={`translate(${layer.x} ${layer.y})`}>
            <g className={animate ? "figure-bob" : undefined} style={layer.delay ? { animationDelay: `${layer.delay}s` } : undefined}>
              <Layer layer={layer} />
            </g>
          </g>
        ))}
      </PixelPicture>
    </div>
  );
}
