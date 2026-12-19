import { useEffect, useRef, useSyncExternalStore } from "react";

import { PixelTooltip } from "@/components/pixel-tooltip";
import { sitePictureSrc, useSite } from "@/lib/site";
import {
  armAudio,
  isSoundEnabled,
  playTap,
  setSoundEnabled,
  subscribeSound,
  unlockAudio,
} from "@/lib/sound";
import { cn } from "@/lib/utils";

/**
 * The sound key: one square of air with a pixel speaker in it, crossed out
 * while sound is off. It has no box around it, so its name lives on the card
 * that opens on hover and keyboard focus, and in its name for a screen reader.
 */
const KEY =
  "flex h-11 w-11 shrink-0 items-center justify-center text-ink-soft transition-colors hover:text-foreground focus-visible:text-foreground md:h-10 md:w-10";

/** A little pixel speaker, crossed out while sound is off. Drawn on a 12-cell grid at two pixels a cell. */
export function SpeakerIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 12 12" width="24" height="24" aria-hidden="true" shapeRendering="crispEdges">
      <rect x="1" y="4" width="2" height="4" fill="currentColor" />
      <rect x="3" y="2" width="2" height="8" fill="currentColor" />
      {on ? (
        <>
          <rect x="7" y="3" width="1" height="6" fill="currentColor" />
          <rect x="9" y="2" width="1" height="8" fill="currentColor" />
        </>
      ) : (
        <>
          <rect x="6" y="3" width="1" height="1" fill="currentColor" />
          <rect x="7" y="4" width="1" height="1" fill="currentColor" />
          <rect x="8" y="5" width="1" height="2" fill="currentColor" />
          <rect x="7" y="7" width="1" height="1" fill="currentColor" />
          <rect x="6" y="8" width="1" height="1" fill="currentColor" />
        </>
      )}
    </svg>
  );
}

/**
 * The sound switch: shows whether sound is on, flips it, and keeps the choice
 * in localStorage. It stops its press from reaching a screen that treats a
 * click as "next".
 *
 * With a mouse or the keyboard the click flips the switch. A finger has no
 * hover to read the card with, so the press itself flips the switch, as a
 * marker of the section outline moves the page, and the card follows with the
 * new state; the click that ends the same tap is left alone.
 */
export function SoundToggle({ className }: { className?: string }) {
  const on = useSyncExternalStore(subscribeSound, isSoundEnabled, () => true);
  const lastPointer = useRef<string | null>(null);
  const { site } = useSite();
  const picture = sitePictureSrc(site.pictures, on ? "sound-on" : "sound-off");

  useEffect(() => {
    armAudio();
  }, []);

  function flip() {
    armAudio();
    const next = !on;
    setSoundEnabled(next);
    if (next) {
      unlockAudio();
      playTap();
    }
  }

  return (
    <PixelTooltip label="Sound" content={on ? "Sound on" : "Sound off"} cardClassName="left-auto right-0">
      <button
        type="button"
        aria-label="Sound"
        aria-pressed={on}
        onPointerDown={(event) => {
          lastPointer.current = event.pointerType;
        }}
        onPointerUp={(event) => {
          if (event.pointerType !== "mouse") flip();
        }}
        // The keyboard flips the switch on its own click, whatever pointer touched it last.
        onKeyDown={() => {
          lastPointer.current = null;
        }}
        onClick={(event) => {
          event.stopPropagation();
          if (lastPointer.current !== null && lastPointer.current !== "mouse") return;
          flip();
        }}
        className={cn(KEY, className)}
      >
        {picture ? (
          // A picture the site's administrator uploaded stands in for the app's own speaker.
          <img src={picture} alt="" aria-hidden="true" width={24} height={24} className="h-6 w-6 [image-rendering:pixelated]" />
        ) : (
          <SpeakerIcon on={on} />
        )}
      </button>
    </PixelTooltip>
  );
}
