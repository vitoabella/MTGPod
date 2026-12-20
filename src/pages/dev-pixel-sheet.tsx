import { useMemo } from "react";

import {
  CARD_BODIES,
  CARD_HAIRS,
  CARD_SKINS,
  POD_ACCENTS,
  type BannerScene,
  type CardBody,
  type CardHair,
  type CardSkin,
  type PlayerCard,
  type PodAccent,
} from "@shared/api";
import { BUILT_TROPHIES } from "@shared/trophies";

import { Board } from "@/components/board";
import { CommanderArt } from "@/components/commander-art";
import { Glyph } from "@/components/pixel-glyph";
import { PixelPicture, PixelRows } from "@/components/pixel-picture";
import { PairStage } from "@/components/pair-stage";
import { SectionHeading } from "@/components/section-heading";
import { TrophyBadge } from "@/components/awards/trophy-badge";
import { SCENES, drawScene } from "@/lib/banner/scenes";
import { blankFigureRows, blankPortraitRows, playerFigureRows, playerPortraitRows } from "@/lib/pixel/face";
import { GLYPH_NAMES } from "@/lib/pixel/glyphs";
import { PALETTE, paletteSheet } from "@/lib/pixel/palette";
import { pathOfRects } from "@/lib/pixel/picture";
import { PIXEL } from "@/lib/pixel/scale";
import { accentStyle } from "@/lib/pod-skin";
import { useDocumentTitle } from "@/lib/use-document-title";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const BANNER_SCENES: readonly BannerScene[] = ["void", "plains", "island", "swamp", "mountain", "forest", "city"];

function card(body: CardBody, hair: CardHair, skin: CardSkin): PlayerCard {
  return { body, hair, skin, art: "void", colors: [], flavor: null };
}

/** A stand-in for a card's art while the frames are looked at. */
function ArtBlock({ name }: { name: string }) {
  return (
    <div className="flex h-full min-h-[70px] w-full items-center justify-center bg-(--surface) p-2 text-center text-[13px] uppercase tracking-[0.08em] text-ink-soft">
      {name}
    </div>
  );
}

/** A scene drawn on its own, at three pixels a cell, with nobody standing in it. */
function SceneStrip({ scene }: { scene: BannerScene }) {
  const shapes = useMemo(() => drawScene(SCENES.find((candidate) => candidate.id === scene)!, 240, 40).shapes(), [scene]);
  return (
    <PixelPicture columns={240} rows={40} cell={3}>
      {shapes.map(({ color, rects }) => (
        <path key={color} fill={color} d={pathOfRects(rects)} />
      ))}
    </PixelPicture>
  );
}

/**
 * The developer's pixel sheet: the palette, every portrait, figure, glyph,
 * frame and scene at the size it ships at, so the app's pixel art can be
 * checked against its own rules. Development only: nothing links here.
 */
export function DevPixelSheetPage() {
  useDocumentTitle("Pixel sheet · MTGPod");
  const accents: PodAccent[] = [...POD_ACCENTS];
  const pair: [PlayerCard, PlayerCard] = [card("sturdy", "long", "violet"), card("slim", "spiky", "green")];

  return (
    <div
      className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col gap-8 px-4 py-8 md:px-6"
      style={accentStyle("gold")}
    >
      <header>
        <h1 className="font-display text-4xl leading-none md:text-5xl">Pixel sheet</h1>
        <p className="mt-2 text-[15px] text-ink-soft">
          The Cabinet 64, and every piece of pixel art at the size it ships at: a pixel is {PIXEL} CSS px. Nothing
          here is scaled by a fraction.
        </p>
      </header>

      <section aria-labelledby="sheet-palette">
        <SectionHeading id="sheet-palette">The palette</SectionHeading>
        <div className="mt-4 inline-grid grid-cols-8 gap-2 bg-background p-2">
          {paletteSheet().flatMap((row) =>
            row.map((name) => (
              <div key={name} className="flex flex-col items-center gap-1">
                <span className="block h-8 w-8" style={{ backgroundColor: PALETTE[name] }} />
                <span className="text-[13px] text-ink-faint">{name}</span>
              </div>
            )),
          )}
        </div>
      </section>

      <section aria-labelledby="sheet-portraits">
        <SectionHeading id="sheet-portraits">Portraits: every skin, every hair</SectionHeading>
        <div className="mt-4 flex flex-col gap-2">
          {CARD_SKINS.map((skin) => (
            <div key={skin} className="flex flex-wrap items-end gap-2 border-2 border-border bg-card p-3">
              <span className={LABEL}>{skin}</span>
              {CARD_HAIRS.map((hair) => (
                <PixelRows
                  key={hair}
                  rows={playerPortraitRows({ card: card("sturdy", hair, skin) }, "gold")}
                  cacheKey={`portrait:${skin}:${hair}`}
                  label={`${skin} skin, ${hair} hair`}
                />
              ))}
            </div>
          ))}
          <div className="flex flex-wrap items-end gap-2 border-2 border-border bg-card p-3">
            <span className={LABEL}>Bodies</span>
            {CARD_BODIES.map((body) => (
              <PixelRows
                key={body}
                rows={playerPortraitRows({ card: card(body, "short", "light") }, "gold")}
                cacheKey={`portrait:body:${body}`}
                label={`${body} body`}
              />
            ))}
            <span className={LABEL}>Accents</span>
            {accents.map((accent) => (
              <PixelRows key={accent} rows={playerPortraitRows({ card: card("broad", "bun", "pale") }, accent)} cacheKey={`portrait:accent:${accent}`} />
            ))}
            <span className={LABEL}>Blank</span>
            {accents.map((accent) => (
              <PixelRows key={accent} rows={blankPortraitRows(accent)} cacheKey={`portrait:blank:${accent}`} />
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="sheet-figures">
        <SectionHeading id="sheet-figures">Figures</SectionHeading>
        <div className="mt-4 flex flex-wrap items-end gap-3 border-2 border-border bg-card p-3">
          {CARD_BODIES.map((body, index) => (
            <PixelRows
              key={body}
              rows={playerFigureRows({ card: card(body, CARD_HAIRS[index % CARD_HAIRS.length]!, CARD_SKINS[index % CARD_SKINS.length]!) }, accents[index % accents.length]!)}
              cacheKey={`figure:${body}`}
              label={`${body} figure`}
            />
          ))}
          {accents.map((accent) => (
            <PixelRows key={accent} rows={blankFigureRows(accent)} cacheKey={`figure:blank:${accent}`} />
          ))}
        </div>
        <div className="mt-3">
          <PairStage
            scene="city"
            players={[
              { id: "a", name: "Alex", commander: null, decks: [], claimed: true, tagline: null, accent: "red", card: pair[0], progress: null },
              { id: "b", name: "Sam", commander: null, decks: [], claimed: true, tagline: null, accent: null, card: pair[1], progress: null },
            ]}
            emblem="links"
            animate={false}
            podAccent="gold"
            label="Two characters on a stage"
          />
        </div>
      </section>

      <section aria-labelledby="sheet-glyphs">
        <SectionHeading id="sheet-glyphs">Glyphs and badges</SectionHeading>
        <div className="mt-4 flex flex-wrap items-center gap-3 border-2 border-border bg-card p-3">
          {GLYPH_NAMES.map((name) => (
            <div key={name} className="flex flex-col items-center gap-1">
              <Glyph name={name} />
              <span className="text-[13px] text-ink-faint">{name}</span>
            </div>
          ))}
          {GLYPH_NAMES.slice(0, 4).map((name) => (
            <div key={`stamp-${name}`} className="flex flex-col items-center gap-1 bg-[var(--pod-accent)] p-1">
              <Glyph name={name} stamp="var(--pod-accent-ink)" />
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 border-2 border-border bg-card p-3">
          {BUILT_TROPHIES.map((trophy) => (
            <div key={trophy.id} className="flex flex-col items-center gap-1">
              <TrophyBadge trophyId={trophy.id} tier={0} size={32} />
              <span className="max-w-16 text-center text-[13px] leading-tight text-ink-faint">{trophy.name}</span>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="sheet-frames">
        <SectionHeading id="sheet-frames">Frames</SectionHeading>
        <div className="mt-4 flex flex-wrap items-start gap-4 border-2 border-border bg-card p-3">
          {(["W", "U", "B", "R", "G", "WU", "WUBRG", ""] as const).map((identity) => (
            <div key={identity || "none"} className="w-32">
              <CommanderArt
                card={{
                  id: `sheet-${identity}`,
                  name: `${identity || "Colorless"} frame`,
                  colorIdentity: [...identity] as never,
                  manaCost: null,
                  typeLine: null,
                  imageUrl: null,
                  artUrl: null,
                  scryfallUri: null,
                  artist: null,
                  setCode: null,
                  setName: null,
                }}
                artWidth={128}
              >
                <ArtBlock name={identity || "colorless"} />
              </CommanderArt>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="sheet-scenes">
        <SectionHeading id="sheet-scenes">Scenes</SectionHeading>
        <div className="mt-4 flex flex-col gap-3">
          {BANNER_SCENES.map((scene) => (
            <SceneStrip key={scene} scene={scene} />
          ))}
        </div>
      </section>

      <section aria-labelledby="sheet-board">
        <SectionHeading id="sheet-board">A board</SectionHeading>
        <div className="mt-4">
          <Board>
            <SectionHeading bar emblem="podium" id="sheet-board-bar">
              Leaderboard
            </SectionHeading>
            <p className="mt-4 text-[15px] text-ink-soft">A board is a card: its name is the card&apos;s name.</p>
          </Board>
        </div>
      </section>
    </div>
  );
}

export default DevPixelSheetPage;
