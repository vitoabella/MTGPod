import { useMemo } from "react";

import type { BannerScene, PodAccent } from "@shared/api";

import {
  coverScale,
  drawPodBanner,
  type BannerDrawing,
  type BannerFigure,
  podBannerColumns,
  podBannerLabel,
} from "@/lib/banner/banner-scene";
import { questionMarkColors, shadowColors } from "@/lib/banner/characters";
import { Pen, type PixelShapes } from "@/lib/banner/pen";
import { drawScene, SCENES_BY_ID } from "@/lib/banner/scenes";
import { AVATAR_HEIGHT, AVATAR_WIDTH, avatarColors, type AvatarParts } from "@/lib/pixel/avatar";
import { PALETTE } from "@/lib/pixel/palette";
import { PIXEL, sceneColumns } from "@/lib/pixel/scale";
import { useElementWidth } from "@/lib/pixel/use-element-width";
import { ACCENT_APPEARANCE } from "@/lib/pod-skin";
import { cn } from "@/lib/utils";

/** The grid a scene's small preview is drawn on. */
export const SCENE_PREVIEW_COLUMNS = 48;
export const SCENE_PREVIEW_ROWS = 36;

/** Cells merged into runs, drawn as one path per color. */
function Shapes({ shapes }: { shapes: PixelShapes }) {
  return shapes.map(({ color, rects }) => {
    const d = rects.map((rect) => `M${rect.x} ${rect.y}h${rect.w}v${rect.h}h${-rect.w}z`).join("");
    return <path key={color} fill={color} d={d} />;
  });
}

/** Everything a banner's drawing reads from one figure, as one short key. */
export function figureKeyOf(figure: Pick<BannerFigure, "avatar" | "accent">): string {
  const parts = figure.avatar ?? { body: "-", hair: "-", skin: "-" };
  return [parts.body, parts.hair, parts.skin, figure.accent].join(":");
}

/**
 * A drawn scene as one crisp picture at a whole number of pixels a cell. Each
 * figure idles in its own group, so it can bob and blink on its own.
 */
export function BannerSvg({ drawing, animate, scale }: { drawing: BannerDrawing; animate: boolean; scale: number }) {
  return (
    <svg
      viewBox={`0 0 ${drawing.width} ${drawing.height}`}
      width={drawing.width * scale}
      height={drawing.height * scale}
      shapeRendering="crispEdges"
      focusable="false"
      aria-hidden="true"
      className="block shrink-0"
    >
      <Shapes shapes={drawing.background} />
      {drawing.layers.map((figure, index) => (
        <g key={index} transform={`translate(${figure.x} ${figure.y})`}>
          <g
            className={animate && figure.bob ? "figure-bob" : undefined}
            style={figure.delay ? { animationDelay: `${figure.delay}s` } : undefined}
          >
            <Shapes shapes={figure.shapes} />
            {figure.blink ? (
              <g
                className={animate ? "figure-blink" : undefined}
                style={figure.delay ? { animationDelay: `${figure.delay}s` } : undefined}
              >
                <Shapes shapes={figure.blink} />
              </g>
            ) : null}
          </g>
        </g>
      ))}
    </svg>
  );
}

/**
 * How many times as wide as it is tall a banner's box aims to be, from the sm
 * breakpoint. On a phone every shape aims at five halves. The banner then
 * takes the whole-pixel size that comes closest, so its cells stay square.
 */
const SHAPES = {
  /** The pod page's cover: the full width of the page, where a profile's cover photo stands. */
  cover: 4,
  /** A player's page. */
  page: 3,
  /** A wide strip, for a list of pods. */
  strip: 9 / 2,
} as const;

export type PodBannerShape = keyof typeof SHAPES;

/** The ratio a box of `width` pixels aims at: a laptop's shape, or a phone's. */
function targetRatio(width: number, shape: PodBannerShape): number {
  return width >= 640 ? SHAPES[shape] : 5 / 2;
}

type PodBannerProps = {
  /** The scene the pod has set. */
  scene: BannerScene;
  /** Everyone who stands in the banner, in roster order. */
  figures: readonly BannerFigure[];
  /** False draws every figure standing still, for reduced motion. */
  animate?: boolean;
  shape?: PodBannerShape;
  /** The pod's name. With the figures, it makes the picture's description. */
  name: string;
  className?: string;
};

/**
 * A pod's banner: the scene the pod has set, with everyone on its roster
 * standing in it. It is drawn in whole cells, 40 rows tall and as many columns
 * as whole cells fill at its pixel size, so a wide roster makes the banner
 * take a smaller pixel, and a narrower one, rather than a crowd that hides
 * itself or a cell that is a fraction of a pixel wide.
 */
export function PodBanner({ scene, figures, animate = true, shape = "page", name, className }: PodBannerProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const need = podBannerColumns(figures.length);
  const target = targetRatio(width, shape);
  const scale = coverScale(width, need, target);
  const columns = sceneColumns(width, scale);

  // The figures are read through their characters and accents, so a new array of the same figures redraws nothing.
  const figureKey = figures.map(figureKeyOf).join("\u0000");
  const drawing = useMemo(
    () => drawPodBanner({ scene, figures, width: columns }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scene, figureKey, columns],
  );

  return (
    <div
      ref={ref}
      role="img"
      aria-label={podBannerLabel(name, scene, figures)}
      className={cn("flex w-full justify-center overflow-hidden bg-(--pixel-ink)", className)}
    >
      <BannerSvg drawing={drawing} animate={animate} scale={scale} />
    </div>
  );
}

/** A scene without figures, for choosing between scenes: 96 by 72 pixels at the pixel. */
export function SceneThumbnail({ scene, className }: { scene: BannerScene; className?: string }) {
  const shapes = useMemo(() => {
    const definition = SCENES_BY_ID.get(scene);
    return definition ? drawScene(definition, SCENE_PREVIEW_COLUMNS, SCENE_PREVIEW_ROWS).shapes() : [];
  }, [scene]);
  return (
    <svg
      viewBox={`0 0 ${SCENE_PREVIEW_COLUMNS} ${SCENE_PREVIEW_ROWS}`}
      width={SCENE_PREVIEW_COLUMNS * PIXEL}
      height={SCENE_PREVIEW_ROWS * PIXEL}
      shapeRendering="crispEdges"
      focusable="false"
      aria-hidden="true"
      className={cn("mx-auto block shrink-0", className)}
    >
      <Shapes shapes={shapes} />
    </svg>
  );
}

/** The thumbnail's pixel: three times the pixel, so a whole figure reads at a glance. */
const THUMBNAIL_SCALE = 6;

/** A character standing alone, for choosing between parts of one. Null shows the blank slate. */
export function AvatarThumbnail({
  parts,
  accent,
  scale = THUMBNAIL_SCALE,
  className,
}: {
  parts: AvatarParts | null;
  accent: PodAccent;
  /** Pixels a cell. A whole number, and a multiple of the pixel. */
  scale?: number;
  className?: string;
}) {
  const shapes = useMemo(() => {
    const pen = new Pen(AVATAR_WIDTH, AVATAR_HEIGHT);
    if (parts) {
      pen.paint(0, 0, avatarColors(parts, accent));
    } else {
      // The blank slate: a shadow with the question mark where its face would be.
      pen.paint(0, 0, shadowColors(PALETTE.ink, PALETTE.ether));
      pen.paint(5, 0, questionMarkColors(ACCENT_APPEARANCE[accent].color, PALETTE.ink));
    }
    return pen.shapes();
  }, [parts?.body, parts?.hair, parts?.skin, accent]);

  return (
    <svg
      viewBox={`0 0 ${AVATAR_WIDTH} ${AVATAR_HEIGHT}`}
      width={AVATAR_WIDTH * scale}
      height={AVATAR_HEIGHT * scale}
      shapeRendering="crispEdges"
      focusable="false"
      aria-hidden="true"
      className={cn("mx-auto block shrink-0 bg-(--card)", className)}
    >
      <Shapes shapes={shapes} />
    </svg>
  );
}
