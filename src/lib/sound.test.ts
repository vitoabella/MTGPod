import { afterEach, describe, expect, it, vi } from "vitest";

import {
  SOUND_OFF,
  SOUND_ON,
  SOUND_STORAGE_KEY,
  isSoundEnabled,
  midiFrequency,
  playLocked,
  playSaveChime,
  playTap,
  playTrophyJingle,
  readSoundEnabled,
  setSoundEnabled,
  subscribeSound,
  writeSoundEnabled,
  type SoundStorage,
} from "./sound";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const storage: SoundStorage & { data: Map<string, string> } = {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
  return storage;
}

afterEach(() => {
  setSoundEnabled(true, null);
});

describe("the sound switch's stored state", () => {
  it("is on until this browser says otherwise", () => {
    expect(readSoundEnabled(memoryStorage())).toBe(true);
    expect(readSoundEnabled(null)).toBe(true);
  });

  it("reads on and off", () => {
    expect(readSoundEnabled(memoryStorage({ [SOUND_STORAGE_KEY]: SOUND_ON }))).toBe(true);
    expect(readSoundEnabled(memoryStorage({ [SOUND_STORAGE_KEY]: SOUND_OFF }))).toBe(false);
  });

  it("treats an unreadable value as on rather than crashing", () => {
    expect(readSoundEnabled(memoryStorage({ [SOUND_STORAGE_KEY]: "maybe" }))).toBe(true);
    const broken: SoundStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(readSoundEnabled(broken)).toBe(true);
    expect(() => writeSoundEnabled(false, broken)).not.toThrow();
  });

  it("writes the switch under its own key and reads it back", () => {
    const storage = memoryStorage();
    writeSoundEnabled(false, storage);
    expect(storage.data.get(SOUND_STORAGE_KEY)).toBe(SOUND_OFF);
    expect(readSoundEnabled(storage)).toBe(false);

    writeSoundEnabled(true, storage);
    expect(storage.data.get(SOUND_STORAGE_KEY)).toBe(SOUND_ON);
    expect(readSoundEnabled(storage)).toBe(true);
  });

  it("updates the live switch and tells its subscribers", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeSound(listener);

    setSoundEnabled(false, memoryStorage());
    expect(isSoundEnabled()).toBe(false);
    expect(listener).toHaveBeenCalledTimes(1);

    setSoundEnabled(true, memoryStorage());
    expect(isSoundEnabled()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
    setSoundEnabled(false, memoryStorage());
    expect(listener).toHaveBeenCalledTimes(2);
  });
});

describe("the sound engine", () => {
  it("maps MIDI notes to the usual frequencies", () => {
    expect(midiFrequency(69)).toBeCloseTo(440, 5);
    expect(midiFrequency(81)).toBeCloseTo(880, 5);
    expect(midiFrequency(60)).toBeCloseTo(261.63, 1);
  });

  it("stays silent and safe without a browser audio context", () => {
    expect(() => playTrophyJingle("rule-0", 0)).not.toThrow();
    expect(() => playSaveChime()).not.toThrow();
    expect(() => playTap()).not.toThrow();
    expect(() => playLocked()).not.toThrow();
  });

  it("plays nothing while the switch is off", () => {
    setSoundEnabled(false, memoryStorage());
    expect(isSoundEnabled()).toBe(false);
    expect(() => playTrophyJingle("elder-dragon", 1)).not.toThrow();
  });
});
