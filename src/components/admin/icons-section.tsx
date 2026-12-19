/**
 * The icons of the Admin page: every icon the app uses, where it stands, and
 * the way to put an uploaded one in its place or return to the app's own.
 *
 * Two kinds can be replaced. A picture (the three keys of the owner strip
 * and the two of the sound key) is a PNG file. A pixel icon (the app's ten
 * glyphs and the eight symbols of a card) is a 12 by 12 PNG whose pixels are
 * colors of the palette; the page turns it into the grid the API checks.
 * The trophy motifs, the Mana and Keyrune symbols and the Google mark are
 * listed for viewing only.
 */
import { useState, type ChangeEvent } from "react";

import { SpeakerIcon } from "@/components/awards/sound-toggle";
import { Glyph } from "@/components/pixel-glyph";
import { PixelPicture } from "@/components/pixel-picture";
import { SectionHeading } from "@/components/section-heading";
import { Button } from "@/components/ui/button";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { pathOfRects } from "@/lib/pixel/picture";
import { PIXEL } from "@/lib/pixel/scale";
import { EXPANSION_SYMBOLS } from "@/lib/pixel/set-symbols";
import { pixelIconFromImage, pixelIconPaths, readPng } from "@/lib/site-icons";
import { rememberSite, sitePictureSrc, useSite } from "@/lib/site";
import { playSaveChime } from "@/lib/sound";
import type { SitePicture, SitePixelIcon } from "@shared/api";
import {
  PICTURE_ICON_SLOTS,
  PICTURE_ICONS,
  PICTURE_MAX_BYTES,
  PICTURE_MAX_SIDE,
  PIXEL_ICONS,
  PIXEL_ICON_SIZE,
  pngProblem,
  type PictureIconSlot,
  type PixelIconCells,
  type PixelIconSlot,
} from "@shared/site";

import addPlayerIcon from "@/assets/icons/add-player.png";
import inviteLinkIcon from "@/assets/icons/invite-link.png";
import podSettingsIcon from "@/assets/icons/pod-settings.png";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";
const PANEL = "border-2 border-border p-3";
const FILE =
  "mt-2 block w-full text-[15px] text-foreground file:mr-3 file:border-2 file:border-border file:bg-background file:px-2 file:py-1.5 file:text-[15px] file:font-bold file:text-foreground hover:file:border-foreground";

const OWN_PICTURES: Record<Exclude<PictureIconSlot, "sound-on" | "sound-off">, string> = {
  "pod-settings": podSettingsIcon,
  "invite-link": inviteLinkIcon,
  "add-player": addPlayerIcon,
};

const PICTURE_STAMP = "var(--pod-accent-ink)";

/** An uploaded pixel icon, in its own colors or stamped in one ink. */
function UploadedIcon({ cells, stamp }: { cells: PixelIconCells; stamp?: string }) {
  return (
    <PixelPicture columns={PIXEL_ICON_SIZE} rows={PIXEL_ICON_SIZE} cell={PIXEL} className="shrink-0">
      {pixelIconPaths(cells, stamp).map((path) => (
        <path key={path.color} fill={path.color} d={path.d} />
      ))}
    </PixelPicture>
  );
}

/** The app's own symbol of a card, stamped in one ink as a card stamps it. */
function OwnSymbol({ id, ink }: { id: string; ink: string }) {
  const symbol = EXPANSION_SYMBOLS.find((candidate) => candidate.id === id);
  if (!symbol) return null;
  return (
    <PixelPicture columns={12} rows={12} cell={PIXEL} className="shrink-0">
      <path fill={ink} d={pathOfRects(symbol.shapes.flatMap((shape) => shape.rects))} />
    </PixelPicture>
  );
}

function PictureRow({
  slot,
  picture,
  onSaved,
  onRemoved,
}: {
  slot: PictureIconSlot;
  picture: SitePicture | null;
  onSaved: (picture: SitePicture) => void;
  onRemoved: () => void;
}) {
  const { site } = useSite();
  const [chosen, setChosen] = useState<{ bytes: Uint8Array; fileName: string; preview: string } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const info = PICTURE_ICONS[slot];
  const shownAt = info.shownAt;

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setError("");
    setChosen(null);
    if (!file) return;

    void file.arrayBuffer().then((buffer) => {
      const bytes = new Uint8Array(buffer);
      const problem = pngProblem(bytes, PICTURE_MAX_BYTES, PICTURE_MAX_SIDE);
      if (problem) {
        setError(problem);
        return;
      }
      setChosen({ bytes, fileName: file.name, preview: URL.createObjectURL(new Blob([bytes as BlobPart], { type: "image/png" })) });
    });
  }

  async function save() {
    if (!chosen || busy) return;

    setBusy(true);
    setError("");
    try {
      const answer = await api.uploadPicture(slot, new Blob([chosen.bytes as BlobPart]), chosen.fileName);
      if (!answer.picture) throw new Error("The picture was not saved.");
      playSaveChime();
      URL.revokeObjectURL(chosen.preview);
      setChosen(null);
      onSaved(answer.picture);
    } catch (caught) {
      if (isApiRequestError(caught) && caught.fields.file) setError(caught.fields.file);
      else setError(messageForError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (busy) return;

    setBusy(true);
    setError("");
    try {
      await api.removePicture(slot);
      playSaveChime();
      onRemoved();
    } catch (caught) {
      setError(messageForError(caught));
    } finally {
      setBusy(false);
    }
  }

  const uploaded = sitePictureSrc(site.pictures, slot);

  return (
    <div className={PANEL}>
      <h4 className="font-display text-2xl leading-none md:text-3xl">{info.label}</h4>
      <p className="mt-1 text-[15px] leading-snug text-ink-soft">{info.where}</p>

      <div className="mt-3 flex flex-wrap items-center gap-6">
        <div className="flex items-center gap-2">
          <span className={LABEL}>In use</span>
          {uploaded ? (
            <img src={uploaded} alt="" width={shownAt} height={shownAt} className="[image-rendering:pixelated]" style={{ width: shownAt, height: shownAt }} />
          ) : slot === "sound-on" || slot === "sound-off" ? (
            <SpeakerIcon on={slot === "sound-on"} />
          ) : (
            <img src={OWN_PICTURES[slot]} alt="" width={shownAt} height={shownAt} className="h-8 w-8 [image-rendering:pixelated]" />
          )}
        </div>
        <p className="min-w-0 text-[15px] leading-snug">
          {picture ? (
            <>
              <span className="font-bold text-foreground">{picture.fileName}</span>
              <span className="text-ink-soft">
                {" "}
                · {picture.width} by {picture.height} px · uploaded {new Date(picture.uploadedAt).toLocaleDateString()}
              </span>
            </>
          ) : (
            <span className="text-ink-soft">The app&rsquo;s own picture</span>
          )}
        </p>
      </div>

      <label htmlFor={`admin-picture-${slot}`} className={`${LABEL} mt-4 block`}>
        Choose a PNG picture
      </label>
      <input id={`admin-picture-${slot}`} type="file" accept="image/png" onChange={choose} className={FILE} />
      <p className="mt-2 text-[13px] leading-snug text-ink-faint">
        A PNG of at most {PICTURE_MAX_SIDE} by {PICTURE_MAX_SIDE} pixels and {Math.round(PICTURE_MAX_BYTES / 1024)} KB. It
        is shown at {shownAt} px, without smoothing.
      </p>

      {chosen ? (
        <p className="mt-3 flex items-center gap-3 text-[15px] leading-snug">
          <span className={LABEL}>Ready to save</span>
          <img src={chosen.preview} alt="" className="size-8 [image-rendering:pixelated]" />
          <span className="break-all">{chosen.fileName}</span>
        </p>
      ) : null}
      {error ? (
        <p role="alert" className={`${FIELD_ERROR} mt-3`}>
          {error}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-3">
        <Button variant="pixel" size="lg" className="h-11 px-4 md:h-10" disabled={busy || chosen === null} onClick={() => void save()}>
          {busy ? "Saving…" : "Save this picture"}
        </Button>
        {picture ? (
          <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" disabled={busy} onClick={() => void remove()}>
            Use the app&rsquo;s own picture again
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function PixelIconRow({
  slot,
  icon,
  onSaved,
  onRemoved,
}: {
  slot: PixelIconSlot;
  icon: SitePixelIcon | null;
  onSaved: (icon: SitePixelIcon) => void;
  onRemoved: () => void;
}) {
  const [chosen, setChosen] = useState<PixelIconCells | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const info = PIXEL_ICONS.find((candidate) => candidate.slot === slot);
  const isGlyph = slot.startsWith("glyph:");
  const glyphName = slot.slice("glyph:".length);
  const symbolId = slot.slice("symbol:".length);
  const cells = chosen ?? icon?.cells ?? null;

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setError("");
    setChosen(null);
    if (!file) return;

    try {
      const grid = pixelIconFromImage(await readPng(file));
      if ("problem" in grid) {
        setError(grid.problem);
        return;
      }
      setChosen(grid.cells);
    } catch {
      setError("That picture could not be read. Use a PNG file.");
    }
  }

  async function save() {
    if (!chosen || busy) return;

    setBusy(true);
    setError("");
    try {
      const answer = await api.savePixelIcon(slot, chosen.map((row) => [...row]));
      if (!answer.icon) throw new Error("The icon was not saved.");
      playSaveChime();
      setChosen(null);
      onSaved(answer.icon);
    } catch (caught) {
      if (isApiRequestError(caught) && caught.fields.cells) setError(caught.fields.cells);
      else setError(messageForError(caught));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (busy) return;

    setBusy(true);
    setError("");
    try {
      await api.removePixelIcon(slot);
      playSaveChime();
      onRemoved();
    } catch (caught) {
      setError(messageForError(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className={PANEL}>
      <h4 className="font-display text-2xl leading-none md:text-3xl">{info?.label ?? slot}</h4>
      <p className="mt-1 text-[15px] leading-snug text-ink-soft">{info?.where}</p>

      <div className="mt-3 flex flex-wrap items-center gap-6">
        <div className="flex items-center gap-2">
          <span className={LABEL}>In use</span>
          {cells ? (
            isGlyph ? (
              <UploadedIcon cells={cells} />
            ) : (
              <UploadedIcon cells={cells} stamp="var(--foreground)" />
            )
          ) : isGlyph ? (
            <Glyph name={glyphName} />
          ) : (
            <OwnSymbol id={symbolId} ink="var(--foreground)" />
          )}
        </div>
        {isGlyph ? (
          <div className="flex items-center gap-2">
            <span className={LABEL}>Stamped</span>
            {cells ? <UploadedIcon cells={cells} stamp={PICTURE_STAMP} /> : <Glyph name={glyphName} stamp={PICTURE_STAMP} />}
          </div>
        ) : null}
        <p className="text-[15px] leading-snug text-ink-soft">{icon ? "An uploaded icon" : "The app&rsquo;s own icon"}</p>
      </div>

      <label htmlFor={`admin-pixel-icon-${slot}`} className={`${LABEL} mt-4 block`}>
        Choose a {PIXEL_ICON_SIZE} by {PIXEL_ICON_SIZE} PNG
      </label>
      <input id={`admin-pixel-icon-${slot}`} type="file" accept="image/png" onChange={choose} className={FILE} />
      <p className="mt-2 text-[13px] leading-snug text-ink-faint">
        One pixel for each cell. Each pixel is a color of the palette or fully empty, with no smoothing.
        {isGlyph ? "" : " A card&rsquo;s symbol is drawn in one color only."}
      </p>

      {error ? (
        <p role="alert" className={`${FIELD_ERROR} mt-3`}>
          {error}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-3">
        <Button variant="pixel" size="lg" className="h-11 px-4 md:h-10" disabled={busy || chosen === null} onClick={() => void save()}>
          {busy ? "Saving…" : "Save this icon"}
        </Button>
        {icon ? (
          <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" disabled={busy} onClick={() => void remove()}>
            Use the app&rsquo;s own icon again
          </Button>
        ) : null}
      </div>
    </li>
  );
}

export function IconsSection() {
  const { site } = useSite();

  function savedPicture(picture: SitePicture) {
    const pictures = [...site.pictures.filter((kept) => kept.slot !== picture.slot), picture];
    rememberSite({ ...site, pictures });
  }

  function removedPicture(slot: PictureIconSlot) {
    rememberSite({ ...site, pictures: site.pictures.filter((kept) => kept.slot !== slot) });
  }

  function savedIcon(icon: SitePixelIcon) {
    const pixelIcons = [...site.pixelIcons.filter((kept) => kept.slot !== icon.slot), icon];
    rememberSite({ ...site, pixelIcons });
  }

  function removedIcon(slot: PixelIconSlot) {
    rememberSite({ ...site, pixelIcons: site.pixelIcons.filter((kept) => kept.slot !== slot) });
  }

  return (
    <section aria-labelledby="admin-icons-heading" className="mt-10 border-t-2 border-border pt-8">
      <SectionHeading id="admin-icons-heading">Icons</SectionHeading>
      <p className="mt-4 max-w-prose text-[15px] leading-relaxed text-ink-soft">
        Every icon the app uses. A picture or a pixel icon may be replaced by one you upload; the rest are listed for
        viewing only.
      </p>

      <h3 className="mt-6 font-display text-2xl leading-none md:text-3xl">Pictures</h3>
      <div className="mt-3 space-y-4">
        {PICTURE_ICON_SLOTS.map((slot) => (
          <PictureRow
            key={slot}
            slot={slot}
            picture={site.pictures.find((picture) => picture.slot === slot) ?? null}
            onSaved={savedPicture}
            onRemoved={() => removedPicture(slot)}
          />
        ))}
      </div>

      <h3 className="mt-8 font-display text-2xl leading-none md:text-3xl">Pixel icons</h3>
      <ul className="mt-3 space-y-4">
        {PIXEL_ICONS.map((icon) => (
          <PixelIconRow
            key={icon.slot}
            slot={icon.slot}
            icon={site.pixelIcons.find((kept) => kept.slot === icon.slot) ?? null}
            onSaved={savedIcon}
            onRemoved={() => removedIcon(icon.slot)}
          />
        ))}
      </ul>

      <h3 className="mt-8 font-display text-2xl leading-none md:text-3xl">Never replaced</h3>
      <ul className="mt-3 space-y-2 text-[15px] leading-relaxed text-ink-soft">
        <li>The 22 trophy motifs, whose colors follow each step of their trophy.</li>
        <li>The mana symbols and the set symbols of the game, from the Mana and Keyrune fonts.</li>
        <li>The Google mark on the sign-in button, shown as Google draws it.</li>
      </ul>
    </section>
  );
}
