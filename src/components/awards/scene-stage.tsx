/**
 * The scene kit's stage: decorative arcade furniture drawn behind one award.
 *
 * Two layers keep the trophy readable:
 * - `BadgeFx` draws the category's own effect inside the badge's stage, so a
 *   banner, burst, table, ladder or dust never runs through the words.
 * - `SceneStage` draws the full-bleed moments (a scanline wipe, a boss flash)
 *   and carries the category and intensity for the stylesheet.
 *
 * Each trophy brings its own palette, and a higher step adds more pieces and
 * faster beats through `intensity`.
 */

import type { CSSProperties, ReactNode } from "react";

import type { BadgePalette } from "@/lib/awards/badges";
import type { AwardScene } from "@/lib/awards/scenes";

/** Mana colors for the variety burst. Black carries a soft edge so it reads. */
const BURST_COLORS = ["#f1ead0", "#3b9ae1", "#1d1b22", "#ef4b3a", "#3fa65b"];
const MANA_BLACK = "#1d1b22";
const SOFT_INK = "#cfc8ad";

function custom(values: Record<string, string | number>): CSSProperties {
  return values as unknown as CSSProperties;
}

function BannerFx({ intensity, palette }: { intensity: number; palette: BadgePalette }) {
  const bars = 7 + intensity;
  return (
    <>
      <div className="aw-banner">
        {Array.from({ length: bars }, (_, index) => {
          const width = Math.round(46 + Math.sin(((index + 1) / (bars + 1)) * Math.PI) * 48);
          return (
            <span
              key={index}
              className="aw-banner-bar"
              style={custom({ "--i": index, "--w": `${width}%` })}
            />
          );
        })}
      </div>
      {Array.from({ length: 6 + intensity * 3 }, (_, index) => (
        <span
          key={`bit-${index}`}
          className="aw-bit"
          style={custom({
            "--x": `${(index * 37 + 11) % 100}%`,
            "--delay": `${(index % 6) * 90}ms`,
            "--size": `${4 + (index % 3) * 2}px`,
            background: index % 4 === 0 ? palette.accent : palette.highlight,
          })}
        />
      ))}
    </>
  );
}

function BurstFx({ intensity }: { intensity: number }) {
  const count = 10 + intensity * 3;
  return (
    <>
      {Array.from({ length: count }, (_, index) => {
        const angle = (index / count) * Math.PI * 2 + 0.4;
        const dx = Math.round(Math.cos(angle) * (92 + (index % 4) * 16));
        const dy = Math.round(Math.sin(angle) * (50 + (index % 3) * 8));
        const color = BURST_COLORS[index % BURST_COLORS.length] ?? BURST_COLORS[0]!;
        return (
          <span
            key={index}
            className="aw-pip"
            style={custom({
              "--dx": `${dx}px`,
              "--dy": `${dy}px`,
              "--delay": `${(index % 5) * 35}ms`,
              background: color,
              borderColor: color === MANA_BLACK ? SOFT_INK : "transparent",
            })}
          />
        );
      })}
    </>
  );
}

function TableFx({ intensity }: { intensity: number }) {
  const columns = 4;
  const seats = 12;
  return (
    <div className="aw-table">
      {Array.from({ length: seats }, (_, index) => {
        const row = Math.floor(index / columns);
        const delay = row * (180 - intensity * 20) + (index % columns) * 55;
        return (
          <span key={index} className="aw-seat" style={custom({ "--delay": `${delay}ms` })} />
        );
      })}
    </div>
  );
}

function LadderFx({ intensity }: { intensity: number }) {
  const rungs = 5 + intensity;
  return (
    <div className="aw-ladder">
      {Array.from({ length: rungs }, (_, index) => (
        <span
          key={index}
          className="aw-rung"
          style={custom({
            "--delay": `${index * 70}ms`,
            width: `${72 + (index % 3) * 12}%`,
            alignSelf: "center",
          })}
        />
      ))}
      <span className="aw-climber" />
    </div>
  );
}

function SparkFx({ intensity, palette }: { intensity: number; palette: BadgePalette }) {
  const sparks = 8 + intensity * 4;
  return (
    <>
      {Array.from({ length: sparks }, (_, index) => {
        const angle = (index / sparks) * Math.PI * 2;
        const dx = Math.round(Math.cos(angle) * (80 + (index % 4) * 16));
        const dy = Math.round(Math.sin(angle) * (46 + (index % 3) * 10));
        return (
          <span
            key={index}
            className="aw-spark"
            style={custom({
              "--dx": `${dx}px`,
              "--dy": `${dy}px`,
              "--delay": `${(index % 4) * 45}ms`,
              "--size": `${6 + (index % 3) * 3}px`,
              background: index % 3 === 0 ? palette.highlight : palette.accent,
            })}
          />
        );
      })}
    </>
  );
}

function DustFx({ intensity, palette }: { intensity: number; palette: BadgePalette }) {
  const dust = 5 + intensity * 2;
  return (
    <>
      {Array.from({ length: dust }, (_, index) => {
        const side = index % 2 === 0 ? -1 : 1;
        return (
          <span
            key={index}
            className="aw-spark"
            style={custom({
              "--dx": `${side * (54 + (index % 4) * 14)}px`,
              "--dy": `${26 + (index % 3) * 10}px`,
              "--delay": `${300 + (index % 4) * 40}ms`,
              "--size": `${4 + (index % 3) * 2}px`,
              background: index % 3 === 0 ? palette.accent : palette.highlight,
            })}
          />
        );
      })}
    </>
  );
}

/** The effect that belongs to the badge, kept inside the badge's stage. */
export function BadgeFx({ scene, palette }: { scene: AwardScene; palette: BadgePalette }) {
  switch (scene.kind) {
    case "banner":
      return <BannerFx intensity={scene.intensity} palette={palette} />;
    case "burst":
      return <BurstFx intensity={scene.intensity} />;
    case "table":
      return <TableFx intensity={scene.intensity} />;
    case "scan":
      return null;
    case "ladder":
      return <LadderFx intensity={scene.intensity} />;
    case "boss":
      return (
        <>
          <div className="aw-hp">
            <span className="aw-hp-fill" />
          </div>
          <SparkFx intensity={scene.intensity} palette={palette} />
        </>
      );
    case "pedestal":
      return <DustFx intensity={scene.intensity} palette={palette} />;
  }
}

/** Effects that cross the whole scene for one beat, then clear. */
function FullFx({ scene, palette }: { scene: AwardScene; palette: BadgePalette }) {
  if (scene.kind !== "scan") return null;
  return (
    <>
      <div className="aw-scanlines" />
      <span className="aw-scanbar" style={{ background: palette.accent }} />
    </>
  );
}

export function SceneStage({
  scene,
  palette,
  reduced,
  children,
}: {
  scene: AwardScene;
  palette: BadgePalette;
  /** True when the system asks for less motion; the calm composition is shown. */
  reduced: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className="aw-scene"
      data-kind={scene.kind}
      data-intensity={scene.intensity}
      data-reduced={reduced ? "true" : "false"}
      style={custom({ "--aw-accent": palette.accent, "--aw-highlight": palette.highlight })}
    >
      <div className="aw-fx" aria-hidden="true">
        <FullFx scene={scene} palette={palette} />
      </div>
      <div className="aw-body">{children}</div>
    </div>
  );
}
