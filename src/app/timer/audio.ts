let audioContext: AudioContext | null = null;
let unlocked = false;

type AudioContextCtor = typeof AudioContext;

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const globalWithWebkit = window as Window & { webkitAudioContext?: AudioContextCtor };
  return window.AudioContext ?? globalWithWebkit.webkitAudioContext ?? null;
}

/** Call from a user gesture so completion cues can play later without autoplay blocking. */
export function unlockAudioCue(): boolean {
  const Ctor = getAudioContextCtor();
  if (!Ctor) return false;
  try {
    if (!audioContext) audioContext = new Ctor();
    if (audioContext.state === 'suspended') void audioContext.resume();
    unlocked = true;
    return true;
  } catch {
    return false;
  }
}

export function isAudioUnlocked(): boolean {
  return unlocked;
}

/** Play a short two-tone cue. Returns false when audio has not been unlocked. */
export function playAudioCue(): boolean {
  if (!unlocked || !audioContext) return false;
  try {
    const now = audioContext.currentTime;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(660, now);
    oscillator.frequency.setValueAtTime(880, now + 0.12);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.2, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.34);
    return true;
  } catch {
    return false;
  }
}

export function resetAudioForTests(): void {
  audioContext = null;
  unlocked = false;
}
