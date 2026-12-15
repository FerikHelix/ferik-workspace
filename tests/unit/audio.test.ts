import { afterEach, describe, expect, it } from 'vitest';
import {
  isAudioUnlocked,
  playAudioCue,
  resetAudioForTests,
  unlockAudioCue,
} from '@/app/timer/audio';

interface FakeGain {
  gain: { setValueAtTime: () => void; exponentialRampToValueAtTime: () => void };
  connect: () => void;
}

function makeAudioContextClass() {
  const created = { oscillators: 0, gains: 0, resumed: 0 };
  class FakeAudioContext {
    state = 'suspended';
    currentTime = 0;
    destination = {};
    async resume() {
      created.resumed += 1;
      this.state = 'running';
    }
    createOscillator() {
      created.oscillators += 1;
      return {
        type: 'sine',
        frequency: { setValueAtTime: () => {} },
        connect: () => {},
        start: () => {},
        stop: () => {},
      };
    }
    createGain(): FakeGain {
      created.gains += 1;
      return {
        gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} },
        connect: () => {},
      };
    }
  }
  return { FakeAudioContext, created };
}

const originalWindow = (globalThis as { window?: unknown }).window;

afterEach(() => {
  resetAudioForTests();
  if (originalWindow === undefined) {
    delete (globalThis as { window?: unknown }).window;
  } else {
    (globalThis as { window?: unknown }).window = originalWindow;
  }
});

describe('timer audio cue', () => {
  it('returns false when Web Audio is unavailable', () => {
    delete (globalThis as { window?: unknown }).window;
    expect(unlockAudioCue()).toBe(false);
    expect(playAudioCue()).toBe(false);
    expect(isAudioUnlocked()).toBe(false);
  });

  it('requires a gesture unlock before playing the cue', () => {
    const { FakeAudioContext, created } = makeAudioContextClass();
    (globalThis as { window?: unknown }).window = { AudioContext: FakeAudioContext };
    expect(isAudioUnlocked()).toBe(false);
    expect(playAudioCue()).toBe(false);
    expect(unlockAudioCue()).toBe(true);
    expect(isAudioUnlocked()).toBe(true);
    expect(created.resumed).toBe(1);
    expect(playAudioCue()).toBe(true);
    expect(created.oscillators).toBe(1);
    expect(created.gains).toBe(1);
    // Re-unlocking reuses the already-running context.
    expect(unlockAudioCue()).toBe(true);
    expect(created.resumed).toBe(1);
    expect(playAudioCue()).toBe(true);
    expect(created.oscillators).toBe(2);
  });

  it('handles a throwing AudioContext gracefully', () => {
    class BrokenAudioContext {
      constructor() {
        throw new Error('blocked');
      }
    }
    (globalThis as { window?: unknown }).window = { AudioContext: BrokenAudioContext };
    expect(unlockAudioCue()).toBe(false);
    expect(isAudioUnlocked()).toBe(false);
  });
});
