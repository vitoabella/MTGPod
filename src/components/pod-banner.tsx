import { useMemo } from "react";

import type { BannerCharacter, BannerScene, PodAccent } from "@shared/api";

import {
  bannerColumns,
  BANNER_ROWS,
  drawPodBanner,
  type BannerDrawing,
  type BannerFigure,
  podBannerLabel,
} from "@/lib/banner/banner-scene";
import {
  CHARACTERS_BY_ID,
  characterColors,
  questionMarkColors,
  shadowColors,
} from "@/lib/banner/characters";
import { Pen, type PixelShapes } from "@/lib/banner/pen";
import { drawScene, SCENES_BY_ID } from "@/lib/banner/scenes";
import { useMediaQuery } from "@/lib/banner/use-media-query";
import { ACCENT_APPEARANCE } from "@/lib/pod-skin";
import { cn } from "@/lib/utils";

/** The grid a scene's small preview is drawn on. */
export const SCENE_PREVIEW_COLUMNS = 48;
export const SCENE_PREVIEW_ROWS = 36;

/** Cells merged into runs, drawn as one path per color. */
function Shapes({ shapes }: { shapes: PixelShapes }) {
  return shapes.map(({ color, rects }) => (
    <path
      key={color}
      fill={color}
      d={rects.map((rect) => `M${rect.x} ${rect.y}h${rect.w}v${rect.h}h${-rect.w}z`).join("")}
    />
  ));
}

/** A drawn banner as one crisp picture. Each figure idles in its own group, so it can bob and blink on its own. */
export function BannerSvg({ drawing, animate }: { drawing: BannerDrawing; animate: boolean }) {
  return (
    <svg
      viewBox={`0 0 ${drawing.width} ${drawing.height}`}
      preserveAspectRatio="none"
      shapeRendering="crispEdges"
      focusable="false"
      aria-hidden="true"
      className="absolute inset-0 block h-full w-full"
      style={{ imageRendering: "pixelated" }}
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
 * How many times as wide as it is tall a banner's box is, on a phone and from
 * the sm breakpoint. A banner with more figures than its box has room for is
 * drawn wider, which makes its box shorter than this.
 */
const SHAPES = {
  /** The pod page's cover: the full width of the page, where a profile's cover photo stands. */
  cover: { phone: 5 / 2, desktop: 4 },
  /** A player's page. */
  page: { phone: 5 / 2, desktop: 3 },
  /** A wide strip, for a list of pods. */
  strip: { phone: 5 / 2, desktop: 9 / 2 },
} as const;

export type PodBannerShape = keyof typeof SHAPES;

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
 * as its shape or its figures need, whichever is wider, so a wide roster makes
 * a wider, shorter banner and never a crowd that hides itself.
 */
export function PodBanner({ scene, figures, animate = true, shape = "page", name, className }: PodBannerProps) {
  const wide = useMediaQuery("(min-width: 640px)");
  const columns = bannerColumns(wide ? SHAPES[shape].desktop : SHAPES[shape].phone, figures.length);

  // The figures are read through their characters and accents, so a new array of the same figures redraws nothing.
  const figureKey = figures.map((figure) => `${figure.character ?? "-"}\u0001${figure.accent}`).join("\u0000");
  const drawing = useMemo(
    () => drawPodBanner({ scene, figures, width: columns }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scene, figureKey, columns],
  );

  return (
    <div
      role="img"
      aria-label={podBannerLabel(name, scene, figures)}
      className={cn("relative w-full overflow-hidden bg-background", className)}
      style={{ aspectRatio: `${drawing.width} / ${BANNER_ROWS}` }}
    >
      <BannerSvg drawing={drawing} animate={animate} />
    </div>
  );
}

/** A scene without figures, for choosing between scenes. */
export function SceneThumbnail({ scene, className }: { scene: BannerScene; className?: string }) {
  const shapes = useMemo(() => {
    const definition = SCENES_BY_ID.get(scene);
    return definition ? drawScene(definition, SCENE_PREVIEW_COLUMNS, SCENE_PREVIEW_ROWS).shapes() : [];
  }, [scene]);
  return (
    <svg
      viewBox={`0 0 ${SCENE_PREVIEW_COLUMNS} ${SCENE_PREVIEW_ROWS}`}
      shapeRendering="crispEdges"
      focusable="false"
      aria-hidden="true"
      className={cn("block h-auto w-full", className)}
      style={{ imageRendering: "pixelated" }}
    >
      <Shapes shapes={shapes} />
    </svg>
  );
}

const THUMBNAIL_GROUND = "#15151d";

/** The blank slate's inks on the thumbnail ground. */
const THUMBNAIL_SHADOW = { body: "#08070e", rim: "#6a6484" };

/** The thumbnail's grid: room for the question mark above a 24-cell figure. */
const THUMBNAIL_MARK_ROWS = 10;

/** A character in the given accent, for choosing between characters. Null shows the blank slate. */
export function CharacterThumbnail({
  character,
  accent,
  className,
}: {
  character: BannerCharacter | null;
  accent: PodAccent;
  className?: string;
}) {
  const shapes = useMemo(() => {
    const pen = new Pen(16, THUMBNAIL_MARK_ROWS + 24);
    const definition = character ? CHARACTERS_BY_ID.get(character) : null;
    if (definition) {
      pen.paint(0, THUMBNAIL_MARK_ROWS, characterColors(definition, accent));
    } else {
      // The blank slate, with its question mark centered above.
      const mark = questionMarkColors(ACCENT_APPEARANCE[accent].color, "#0b0a10");
      pen.paint(Math.floor((16 - mark[0].length) / 2), 0, mark);
      pen.paint(0, THUMBNAIL_MARK_ROWS, shadowColors(THUMBNAIL_SHADOW.body, THUMBNAIL_SHADOW.rim));
    }
    return pen.shapes();
  }, [character, accent]);

  return (
    <svg
      viewBox={`0 0 16 ${THUMBNAIL_MARK_ROWS + 24}`}
      shapeRendering="crispEdges"
      focusable="false"
      aria-hidden="true"
      className={cn("block h-auto w-full", className)}
      style={{ imageRendering: "pixelated", backgroundColor: THUMBNAIL_GROUND }}
    >
      <Shapes shapes={shapes} />
    </svg>
  );
}
