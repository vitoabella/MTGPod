/**
 * The app's small sound engine: short chiptune tones made with oscillators.
 * There are no audio files, and nothing plays until the visitor has interacted
 * with the page, which is when a browser lets an audio context start.
 *
 * The switch lives in localStorage under `mtgpod.sound` as "on" or "off" and is
 * on by default. Pages can play `playTrophyJingle`, `playSaveChime`, `playTap`,
 * `playClimbStep`, `playPromotionJingle` or `playLocked`; every one of them
 * stays silent while the switch is off.
 */

import { jingleFor, type Jingle } from "./awards/jingles";

export const SOUND_STORAGE_KEY = "mtgpod.sound";
export const SOUND_ON = "on";
export const SOUND_OFF = "off";

export type SoundStorage = Pick<Storage, "getItem" | "setItem">;

function browserStorage(): SoundStorage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    // Private modes and blocked storage throw on access.
    return null;
  }
}

/** The stored switch, on when this browser has never said otherwise. */
export function readSoundEnabled(storage: SoundStorage | null = browserStorage()): boolean {
  if (!storage) return true;
  try {
    return storage.getItem(SOUND_STORAGE_KEY) !== SOUND_OFF;
  } catch {
    return true;
  }
}

export function writeSoundEnabled(
  enabled: boolean,
  storage: SoundStorage | null = browserStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(SOUND_STORAGE_KEY, enabled ? SOUND_ON : SOUND_OFF);
  } catch {
    // Nothing to do: the switch still works for this visit.
  }
}

let current = true;
let loaded = false;
const listeners = new Set<() => void>();

function snapshot(): boolean {
  if (!loaded) {
    current = readSoundEnabled();
    loaded = true;
  }
  return current;
}

/** The live switch, for React's `useSyncExternalStore` and for the engine. */
export function isSoundEnabled(): boolean {
  return snapshot();
}

export function subscribeSound(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setSoundEnabled(enabled: boolean, storage: SoundStorage | null = browserStorage()): void {
  current = enabled;
  loaded = true;
  writeSoundEnabled(enabled, storage);
  if (!enabled) stopSounds();
  for (const listener of listeners) listener();
}

/** Flip the switch and store the new choice. Returns the new state. */
export function toggleSound(storage: SoundStorage | null = browserStorage()): boolean {
  const next = !snapshot();
  setSoundEnabled(next, storage);
  return next;
}

// --- The audio context and its voices -------------------------------------

let context: AudioContext | null = null;
let contextTried = false;
let armed = false;

const voices = new Set<OscillatorNode>();
const outputs = new Set<GainNode>();

function ensureContext(): AudioContext | null {
  if (context) return context;
  if (contextTried) return null;
  contextTried = true;
  if (typeof window === "undefined") return null;

  const candidate =
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!candidate) return null;

  try {
    context = new candidate();
  } catch {
    context = null;
  }
  return context;
}

/** Resume the audio context. Safe to call from any interaction. */
export function unlockAudio(): void {
  const ctx = ensureContext();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {
      // The browser still wants a gesture; the next one will try again.
    });
  }
}

/**
 * Start listening for the first interaction. Call it once from a screen that
 * offers sound; the listener removes itself after it fires.
 */
export function armAudio(): void {
  if (typeof document === "undefined" || armed) return;
  armed = true;
  const unlock = () => unlockAudio();
  document.addEventListener("pointerdown", unlock, { once: true, passive: true });
  document.addEventListener("keydown", unlock, { once: true });
  document.addEventListener("touchstart", unlock, { once: true, passive: true });
}

function stopSounds(): void {
  for (const voice of voices) {
    try {
      voice.stop();
    } catch {
      // It already stopped.
    }
  }
  voices.clear();
  for (const output of outputs) {
    try {
      output.disconnect();
    } catch {
      // It was already detached.
    }
  }
  outputs.clear();
}

/** MIDI note number to hertz. */
export function midiFrequency(note: number): number {
  return 440 * 2 ** ((note - 69) / 12);
}

function schedule(
  ctx: AudioContext,
  output: GainNode,
  frequency: number,
  wave: OscillatorType,
  start: number,
  duration: number,
  level: number,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(output);
  osc.start(start);
  osc.stop(start + duration + 0.03);
  voices.add(osc);
  osc.onended = () => {
    voices.delete(osc);
    try {
      gain.disconnect();
    } catch {
      // Already detached.
    }
  };
}

/** Play one jingle, quietly. A quiet bass note shadows its first and last note. */
function playJingle(jingle: Jingle, volume: number): void {
  if (!snapshot()) return;
  const ctx = ensureContext();
  if (!ctx || ctx.state === "closed") return;
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {
      // Stay silent until the next interaction unlocks sound.
    });
  }

  const master = ctx.createGain();
  master.gain.value = volume;
  master.connect(ctx.destination);
  outputs.add(master);

  let at = ctx.currentTime + 0.02;
  jingle.notes.forEach((note, index) => {
    const duration = Math.max(0.05, note.beats * jingle.tempo);
    schedule(ctx, master, midiFrequency(jingle.root + note.step), jingle.wave, at, duration, 0.8);
    if (index === 0 || index === jingle.notes.length - 1) {
      schedule(
        ctx,
        master,
        midiFrequency(jingle.root + note.step - 12),
        "triangle",
        at,
        Math.min(duration, 0.3),
        0.22,
      );
    }
    at += duration;
  });

  const done = Math.max(120, (at - ctx.currentTime + 0.15) * 1000);
  setTimeout(() => {
    outputs.delete(master);
    try {
      master.disconnect();
    } catch {
      // Already detached.
    }
  }, done);
}

/** The jingle for a trophy at the step it was earned. */
export function playTrophyJingle(trophyId: string, tier = 0): void {
  playJingle(jingleFor(trophyId, tier), 0.055);
}

/** A small upward chime for a saved game, or any other good news. */
export function playSaveChime(): void {
  playJingle(
    {
      root: 72,
      wave: "triangle",
      tempo: 0.075,
      notes: [
        { step: 0, beats: 1 },
        { step: 4, beats: 1 },
        { step: 7, beats: 2 },
      ],
    },
    0.045,
  );
}

/** A single quiet tick, for pressing something that has no jingle. */
export function playTap(): void {
  playJingle(
    { root: 84, wave: "square", tempo: 0.035, notes: [{ step: 0, beats: 1 }] },
    0.022,
  );
}

/** One step of a pod climbing the board. Each step ticks a little higher than the last. */
export function playClimbStep(step = 0): void {
  const rise = Math.min(12, Math.max(0, Math.trunc(step)) * 2);
  playJingle(
    { root: 72 + rise, wave: "square", tempo: 0.05, notes: [{ step: 0, beats: 1 }] },
    0.03,
  );
}

/** The fanfare for a pod that reaches a new tier, or the board for the first time: a run up, then a held note. */
export function playPromotionJingle(): void {
  playJingle(
    {
      root: 67,
      wave: "square",
      tempo: 0.085,
      notes: [
        { step: 0, beats: 1 },
        { step: 4, beats: 1 },
        { step: 7, beats: 1 },
        { step: 12, beats: 1 },
        { step: 16, beats: 2 },
        { step: 12, beats: 1 },
        { step: 19, beats: 3 },
      ],
    },
    0.05,
  );
}

/** A low thud, for a locked trophy or a refusal. */
export function playLocked(): void {
  playJingle(
    {
      root: 45,
      wave: "triangle",
      tempo: 0.09,
      notes: [
        { step: 0, beats: 1 },
        { step: -2, beats: 2 },
      ],
    },
    0.05,
  );
}
