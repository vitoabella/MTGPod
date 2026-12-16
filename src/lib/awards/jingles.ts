/**
 * One short chiptune jingle per trophy, as data. The sound engine in
 * `src/lib/sound.ts` plays them with oscillators, so there are no audio files.
 *
 * A step changes a jingle the way it changes a badge: the same notes, played
 * higher and held a little longer. Two trophies never share a seed.
 */

export type JingleNote = {
  /** Semitones above the jingle's root note. */
  step: number;
  /** Length in beats. */
  beats: number;
};

export type Jingle = {
  /** MIDI note number of step 0. */
  root: number;
  wave: OscillatorType;
  /** Seconds per beat. */
  tempo: number;
  notes: JingleNote[];
};

export type JingleSeed = {
  root: number;
  wave: OscillatorType;
  tempo: number;
  /** Semitones above the root. */
  steps: number[];
  /** Optional per-note lengths in beats; missing entries are one beat. */
  beats?: number[];
};

/**
 * Roots sit between C4 and E5 so every jingle stays quiet and short, even a
 * step played an octave up.
 */
export const JINGLES: Record<string, JingleSeed> = {
  // A rising major chord: the pod begins.
  "rule-0": { root: 72, wave: "square", tempo: 0.1, steps: [0, 4, 7, 12], beats: [1, 1, 1, 2] },
  // A counting run: games piling up.
  "the-99": { root: 67, wave: "triangle", tempo: 0.085, steps: [0, 2, 4, 7, 9], beats: [1, 1, 1, 1, 2] },
  // A low, old fanfare: seasons going by.
  "elder-dragon": { root: 62, wave: "sawtooth", tempo: 0.12, steps: [0, 5, 7, 12, 7], beats: [1, 1, 1, 2, 1] },
  // A portal opening and closing.
  "command-zone": { root: 69, wave: "square", tempo: 0.09, steps: [0, 7, 12, 7, 4], beats: [1, 1, 2, 1, 2] },
  // Five colors, one after another.
  wubrg: {
    root: 65,
    wave: "triangle",
    tempo: 0.075,
    steps: [0, 2, 4, 5, 7, 9, 11, 12],
    beats: [1, 1, 1, 1, 1, 1, 1, 2],
  },
  // A cheer that lifts at the end.
  "anyone-can-win": { root: 71, wave: "square", tempo: 0.08, steps: [0, 4, 7, 4, 9, 12], beats: [1, 1, 1, 1, 1, 2] },
  // A challenge and its answer.
  "arch-nemesis": { root: 64, wave: "sawtooth", tempo: 0.1, steps: [0, 7, 5, 7, 3, 0], beats: [1, 1, 1, 1, 1, 2] },
  // Three quick blips for three winners.
  "hat-trick": { root: 76, wave: "square", tempo: 0.07, steps: [0, 4, 7, 0, 4, 7, 12], beats: [1, 1, 1, 1, 1, 1, 2] },
  // A ring's shimmer.
  "turn-1-sol-ring": { root: 74, wave: "triangle", tempo: 0.085, steps: [12, 7, 0, 12, 7], beats: [1, 1, 1, 2, 1] },
  // A blast.
  blowout: { root: 60, wave: "sawtooth", tempo: 0.09, steps: [0, 3, 0, 12], beats: [1, 1, 1, 3] },
  // A ticking squeeze toward the last moment.
  "down-to-the-wire": { root: 72, wave: "square", tempo: 0.065, steps: [0, 1, 0, 1, 7], beats: [1, 1, 1, 1, 2] },
  // A calm telling.
  saga: { root: 65, wave: "triangle", tempo: 0.11, steps: [0, 4, 5, 7, 9], beats: [1, 1, 1, 2, 2] },
  // A fast arc of sparks.
  "combo-off": { root: 73, wave: "square", tempo: 0.055, steps: [0, 5, 8, 12, 15], beats: [1, 1, 1, 1, 1] },
  // Slow, heavy steps.
  battlecruiser: { root: 57, wave: "triangle", tempo: 0.15, steps: [0, 2, 3, 5, 7], beats: [1, 1, 1, 1, 2] },
  // A first taste of victory.
  "first-win": { root: 74, wave: "square", tempo: 0.09, steps: [0, 4, 7, 12, 16], beats: [1, 1, 1, 1, 2] },
  // The same two notes, turned over and over.
  grinder: { root: 60, wave: "square", tempo: 0.075, steps: [0, 0, 2, 2, 4], beats: [1, 1, 1, 1, 2] },
  // A winner's fanfare.
  winner: { root: 67, wave: "square", tempo: 0.095, steps: [0, 7, 4, 9, 12], beats: [1, 1, 1, 1, 3] },
  // A run of rolls.
  "on-a-roll": { root: 70, wave: "triangle", tempo: 0.07, steps: [0, 0, 4, 7, 4, 12], beats: [1, 1, 1, 1, 1, 2] },
  // A low, creeping theme.
  boogeyman: { root: 55, wave: "sawtooth", tempo: 0.13, steps: [0, 1, -2, 0], beats: [1, 1, 1, 3] },
  // A crown claimed over a table.
  archenemy: { root: 69, wave: "square", tempo: 0.09, steps: [0, 3, 5, 7, 10, 12], beats: [1, 1, 1, 1, 1, 2] },
  // A wide, steady chord.
  "the-general": { root: 64, wave: "triangle", tempo: 0.13, steps: [0, 7, 12, 19], beats: [1, 1, 1, 3] },
  // A bubbling brew.
  brewer: { root: 71, wave: "square", tempo: 0.06, steps: [0, 2, 5, 7, 10, 12], beats: [1, 1, 1, 1, 1, 2] },
};

/** A stable seed for a trophy id, using a small hash for ids the app does not know. */
export function jingleSeedFor(trophyId: string): JingleSeed {
  const known = JINGLES[trophyId];
  if (known) return known;

  let hash = 0;
  for (let i = 0; i < trophyId.length; i += 1) {
    hash = (hash * 31 + trophyId.charCodeAt(i)) % 997;
  }
  const steps = [0, 2 + (hash % 5), 4 + (hash % 7), 7 + (hash % 3), 12];
  const waves: OscillatorType[] = ["square", "triangle", "sawtooth"];
  return {
    root: 60 + (hash % 12),
    wave: waves[hash % waves.length] ?? "square",
    tempo: 0.07 + (hash % 5) * 0.01,
    steps,
  };
}

/** How much higher a step plays. Step 0 is as written. */
function shiftForTier(tier: number): number {
  if (tier <= 0) return 0;
  return tier === 1 ? 5 : 12;
}

/**
 * The jingle for a trophy at a step: the same notes, higher and held longer as
 * the step rises, so a higher step is recognizable as the same trophy.
 */
export function jingleFor(trophyId: string, tier = 0): Jingle {
  const seed = jingleSeedFor(trophyId);
  const step = Math.max(0, Math.floor(Number.isFinite(tier) ? tier : 0));
  const shift = shiftForTier(step);

  const notes: JingleNote[] = seed.steps.map((note, index) => {
    const written = seed.beats?.[index] ?? 1;
    const last = index === seed.steps.length - 1;
    return {
      step: note + shift,
      beats: last ? written + step * 0.5 : written,
    };
  });

  // From the second step on, close with one more note above the rest.
  if (step >= 2) {
    const top = seed.steps[seed.steps.length - 1] ?? 0;
    notes.push({ step: top + shift + 4, beats: 1 });
  }

  return {
    root: seed.root,
    wave: seed.wave,
    tempo: seed.tempo * Math.max(0.8, 1 - step * 0.06),
    notes,
  };
}

/** A comparable string for a seed, so tests can prove every trophy sounds different. */
export function jingleSignature(seed: JingleSeed): string {
  return [seed.root, seed.wave, seed.tempo, seed.steps.join(","), (seed.beats ?? []).join(",")].join("|");
}
