import { useEffect, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import {
  armAudio,
  isSoundEnabled,
  playTap,
  setSoundEnabled,
  subscribeSound,
  unlockAudio,
} from "@/lib/sound";

/** A little pixel speaker, crossed out while sound is off. */
function SpeakerIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" shapeRendering="crispEdges">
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
 * in localStorage. It stops its click from reaching a screen that treats a
 * click as "next".
 */
export function SoundToggle({ className }: { className?: string }) {
  const on = useSyncExternalStore(subscribeSound, isSoundEnabled, () => true);

  useEffect(() => {
    armAudio();
  }, []);

  return (
    <Button
      type="button"
      variant="pixel-outline"
      aria-pressed={on}
      className={className}
      onClick={(event) => {
        event.stopPropagation();
        armAudio();
        const next = !on;
        setSoundEnabled(next);
        if (next) {
          unlockAudio();
          playTap();
        }
      }}
    >
      <SpeakerIcon on={on} />
      {on ? "Sound on" : "Sound off"}
    </Button>
  );
}
