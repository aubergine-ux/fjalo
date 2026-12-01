import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { audioSource } from '../content';
import { store } from '../state/store';

const SFX = {
  correct: require('../../assets/sfx/correct.mp3'),
  wrong: require('../../assets/sfx/wrong.mp3'),
  complete: require('../../assets/sfx/complete.mp3'),
  tap: require('../../assets/sfx/tap.mp3'),
} as const;

export const SLOW_RATE = 0.7;

let voice: AudioPlayer | null = null;
let effects: AudioPlayer | null = null;
let configured = false;

function configure(): void {
  if (configured) return;
  configured = true;
  setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
}

/** Plays the recording for a word or sentence. Returns false when there is none. */
export function playItem(key: string, options: { slow?: boolean } = {}): boolean {
  const source = audioSource(key);
  if (source === undefined) return false;
  configure();
  try {
    if (!voice) voice = createAudioPlayer(source);
    else voice.replace(source);
    voice.shouldCorrectPitch = true;
    voice.setPlaybackRate(options.slow ? SLOW_RATE : 1);
    voice.seekTo(0).catch(() => {});
    voice.play();
    return true;
  } catch {
    return false;
  }
}

export function stopItem(): void {
  try {
    voice?.pause();
  } catch {
    // The player may already be released.
  }
}

export function playEffect(name: keyof typeof SFX): void {
  if (!store.getState().settings.sounds) return;
  configure();
  try {
    if (!effects) effects = createAudioPlayer(SFX[name]);
    else effects.replace(SFX[name]);
    effects.seekTo(0).catch(() => {});
    effects.play();
  } catch {
    // Sound effects are decoration; never let them break a lesson.
  }
}
