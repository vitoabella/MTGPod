/**
 * The fonts of the Admin page: one place for each of the app's two text
 * fonts. The administrator chooses a font file, sees a few lines of the site
 * drawn in it, and saves it or returns to the app's own font. The type of a
 * file is told from its bytes here as well as on the server, so a wrong file
 * is refused before it is sent.
 */
import { useEffect, useState, type ChangeEvent } from "react";

import { SectionHeading } from "@/components/section-heading";
import { Button } from "@/components/ui/button";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { applySiteFonts, fileSizeWords } from "@/lib/site-fonts";
import { rememberSite, useSite } from "@/lib/site";
import { playSaveChime } from "@/lib/sound";
import type { SiteFont } from "@shared/api";
import {
  FONT_SLOTS,
  FONT_SLOT_NAMES,
  OWN_FONTS,
  fontFileNameOf,
  fontFormatOf,
  type FontFormat,
  type FontSlot,
} from "@shared/site";
import { LIMITS } from "@shared/api";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";
const PANEL = "border-2 border-border p-3";
const PREVIEW_FAMILY: Record<FontSlot, string> = { display: "Preview Display", body: "Preview Body" };

/** A file the administrator chose, checked before it is sent. */
type Chosen = { bytes: Uint8Array; fileName: string; format: FontFormat };

function describeFormat(format: FontFormat): string {
  return { woff2: "WOFF2", woff: "WOFF", truetype: "TrueType", opentype: "OpenType" }[format];
}

/** The lines a font is tried on: a title, a score, a line of text and a label. */
function Lines({ display, body }: { display: string; body: string }) {
  return (
    <div className="border-2 border-border bg-background p-4">
      <p className="font-display text-4xl leading-none md:text-5xl" style={{ fontFamily: display }}>
        Thursday Night Pod
      </p>
      <p className="mt-2 font-display text-5xl leading-none" style={{ fontFamily: display }}>
        1,250
      </p>
      <p className="mt-3 text-base leading-relaxed" style={{ fontFamily: body }}>
        Games after work, recorded season by season.
      </p>
      <p className="mt-2 text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft" style={{ fontFamily: body }}>
        Leaderboard · Season 4
      </p>
    </div>
  );
}

function SlotEditor({
  slot,
  font,
  onSaved,
  onRemoved,
}: {
  slot: FontSlot;
  font: SiteFont | null;
  onSaved: (font: SiteFont) => void;
  onRemoved: () => void;
}) {
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const family = PREVIEW_FAMILY[slot];

  // A chosen file is shown in the sample lines through a font the browser loads from its bytes.
  useEffect(() => {
    if (!chosen) return;
    let cancelled = false;
    const face = new FontFace(family, chosen.bytes.buffer as ArrayBuffer);
    void face.load().then((loaded) => {
      if (cancelled) return;
      document.fonts.add(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [chosen, family]);

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setError("");
    setChosen(null);
    if (!file) return;

    const fileName = fontFileNameOf(file.name, LIMITS.uploadedName);
    void file.arrayBuffer().then((buffer) => {
      const bytes = new Uint8Array(buffer);
      if (bytes.length === 0) {
        setError("That file is empty.");
        return;
      }
      if (bytes.length > LIMITS.fontBytes) {
        setError(`Use a file of at most ${Math.round(LIMITS.fontBytes / 1_048_576)} MB.`);
        return;
      }
      const format = fontFormatOf(bytes);
      if (!format) {
        setError("That is not a font file this app can use. Use a .woff2, .woff, .ttf or .otf file.");
        return;
      }
      setChosen({ bytes, fileName: fileName || file.name, format });
    });
  }

  async function save() {
    if (!chosen || busy) return;

    setBusy(true);
    setError("");
    try {
      const answer = await api.uploadFont(slot, new Blob([chosen.bytes as BlobPart]), chosen.fileName);
      if (!answer.font) throw new Error("The font was not saved.");
      playSaveChime();
      setChosen(null);
      onSaved(answer.font);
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
      await api.removeFont(slot);
      playSaveChime();
      onRemoved();
    } catch (caught) {
      setError(messageForError(caught));
    } finally {
      setBusy(false);
    }
  }

  const previewDisplay = slot === "display" ? `"${family}", ` : "";
  const previewBody = slot === "body" ? `"${family}", ` : "";

  return (
    <div className={PANEL}>
      <h3 className="font-display text-2xl leading-none md:text-3xl">{FONT_SLOT_NAMES[slot]}</h3>
      <p className="mt-1 text-[15px] leading-snug text-ink-soft">{OWN_FONTS[slot].note}</p>

      <p className="mt-3 text-[15px] leading-snug">
        <span className={LABEL}>In use: </span>
        {font ? (
          <>
            <span className="font-bold text-foreground">{font.fileName}</span>
            <span className="text-ink-soft">
              {" "}
              · {describeFormat(font.format)} · {fileSizeWords(font.bytes)} · uploaded{" "}
              {new Date(font.uploadedAt).toLocaleDateString()}
            </span>
          </>
        ) : (
          <>
            <span className="font-bold text-foreground">The app&rsquo;s own font</span>
            <span className="text-ink-soft"> · {OWN_FONTS[slot].family}</span>
          </>
        )}
      </p>

      <div className="mt-4">
        <label htmlFor={`admin-font-${slot}`} className={LABEL}>
          Choose a font file
        </label>
        <input
          id={`admin-font-${slot}`}
          type="file"
          accept=".woff2,.woff,.ttf,.otf"
          onChange={choose}
          className="mt-2 block w-full text-[15px] text-foreground file:mr-3 file:border-2 file:border-border file:bg-background file:px-2 file:py-1.5 file:text-[15px] file:font-bold file:text-foreground hover:file:border-foreground"
        />
      </div>
      <p className="mt-2 text-[13px] leading-snug text-ink-faint">
        A .woff2, .woff, .ttf or .otf file of at most {Math.round(LIMITS.fontBytes / 1_048_576)} MB. Only upload a font
        you are allowed to use on the web.
      </p>

      <div className="mt-4" aria-label={`Sample in the chosen ${FONT_SLOT_NAMES[slot].toLowerCase()}`}>
        <Lines
          display={`${previewDisplay}"Jersey 15", ui-monospace, monospace`}
          body={`${previewBody}"Pixelify Sans", ui-monospace, monospace`}
        />
        <p className="mt-1 text-[13px] leading-snug text-ink-faint">
          A title, a score, a line of text and a label. A different font can make a heading wrap or a score lose its
          even width.
        </p>
      </div>

      {chosen ? (
        <p className="mt-3 text-[15px] leading-snug">
          <span className={LABEL}>Ready to save: </span>
          <span className="font-bold text-foreground">{chosen.fileName}</span>
          <span className="text-ink-soft">
            {" "}
            · {describeFormat(chosen.format)} · {fileSizeWords(chosen.bytes.length)}
          </span>
        </p>
      ) : null}
      {error ? (
        <p role="alert" className={`${FIELD_ERROR} mt-3`}>
          {error}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-3">
        <Button variant="pixel" size="lg" className="h-11 px-4 md:h-10" disabled={busy || chosen === null} onClick={() => void save()}>
          {busy ? "Saving…" : "Save this font"}
        </Button>
        {font ? (
          <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" disabled={busy} onClick={() => void remove()}>
            Use the app&rsquo;s own font again
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function FontsSection() {
  const { site } = useSite();

  function replace(font: SiteFont | null) {
    const others = site.fonts.filter((kept) => kept.slot !== font?.slot);
    const fonts = font ? [...others, font] : others;
    rememberSite({ ...site, fonts });
    applySiteFonts(fonts);
  }

  return (
    <section aria-labelledby="admin-fonts-heading" className="mt-10 border-t-2 border-border pt-8">
      <SectionHeading id="admin-fonts-heading">Fonts</SectionHeading>
      <p className="mt-4 max-w-prose text-[15px] leading-relaxed text-ink-soft">
        The app has two text fonts. Either may be replaced by a font you upload, for every page of the site. The two
        icon fonts, for mana symbols and set symbols, are never replaced.
      </p>
      <div className="mt-5 space-y-6">
        {FONT_SLOTS.map((slot) => (
          <SlotEditor
            key={slot}
            slot={slot}
            font={site.fonts.find((font) => font.slot === slot) ?? null}
            onSaved={replace}
            onRemoved={() => replace(null)}
          />
        ))}
      </div>
    </section>
  );
}
