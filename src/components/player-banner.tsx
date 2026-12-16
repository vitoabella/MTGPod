import { useMemo, useRef } from "react";

import {
  EMPTY_BANNER,
  type BannerCharacter,
  type BannerScene,
  type CommanderCard,
  type PlayerBanner as PlayerBannerData,
  type PodAccent,
} from "@shared/api";

import {
  bannerColumns,
  bannerFigures,
  bannerLabel,
  BANNER_ROWS,
  drawBanner,
  type BannerDrawing,
} from "@/lib/banner/banner-scene";
import {
  CHARACTERS_BY_ID,
  characterColors,
  questionMarkColors,
  shadowColors,
} from "@/lib/banner/characters";
import { Pen, type PixelShapes } from "@/lib/banner/pen";
import { drawScene, SCENES_BY_ID } from "@/lib/banner/scenes";
import { useElementSize } from "@/lib/banner/use-element-size";
import { ACCENT_APPEARANCE } from "@/lib/pod-skin";
import { cn } from "@/lib/utils";

/** The banner a player carries, with a stand-in for an older answer that has none. */
export function bannerOf(player: { banner?: PlayerBannerData | null }): PlayerBannerData {
  return player.banner ?? EMPTY_BANNER;
}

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
            className={animate && figure.bob ? "commander-bob" : undefined}
            style={figure.delay ? { animationDelay: `${figure.delay}s` } : undefined}
          >
            <Shapes shapes={figure.shapes} />
            {figure.blink ? (
              <g
                className={animate ? "commander-blink" : undefined}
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

const SHAPES = {
  /** The player page: taller on a phone so the figures stay large. */
  page: "aspect-[5/2] sm:aspect-[3/1]",
  /** A wide strip, for a list of banners. */
  strip: "aspect-[5/2] sm:aspect-[9/2]",
} as const;

type PlayerBannerProps = {
  banner: PlayerBannerData;
  /** The accent the player's cloth and question mark are drawn in. */
  accent: PodAccent;
  /** The commanders who stand in when none are chosen: the player's most-played ones. */
  mostPlayed?: readonly CommanderCard[];
  /** False draws every figure standing still, for reduced motion. */
  animate?: boolean;
  shape?: keyof typeof SHAPES;
  /** The player's name, for the picture's description. */
  name: string;
  className?: string;
};

/**
 * The scene at the top of a player's page. It is drawn to fit its box: the
 * picture is always 40 cells tall and as wide as the box, so a wider banner
 * shows more of the scene and never stretches a figure.
 */
export function PlayerBanner({
  banner,
  accent,
  mostPlayed = [],
  animate = true,
  shape = "page",
  name,
  className,
}: PlayerBannerProps) {
  const box = useRef<HTMLDivElement>(null);
  const size = useElementSize(box);

  const figures = bannerFigures(banner, mostPlayed);
  const commanderKey = figures.commanders.map((card) => card.id).join("\u0000");
  const columns = size ? bannerColumns(size.width, size.height) : 0;

  const drawing = useMemo(
    () =>
      columns > 0
        ? drawBanner({
            scene: figures.scene,
            accent,
            character: figures.character,
            commanders: figures.commanders,
            width: columns,
            height: BANNER_ROWS,
          })
        : null,
    // The commanders are read through their ids, so a new array of the same cards redraws nothing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [figures.scene, accent, figures.character, commanderKey, columns],
  );

  return (
    <div
      ref={box}
      role="img"
      aria-label={bannerLabel(figures, name)}
      className={cn("relative w-full overflow-hidden bg-background", SHAPES[shape], className)}
    >
      {drawing ? <BannerSvg drawing={drawing} animate={animate} /> : null}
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
