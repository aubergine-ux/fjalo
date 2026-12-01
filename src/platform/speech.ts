import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { Platform } from 'react-native';

const LOCALES: Record<string, string> = { sq: 'sq-AL', sk: 'sk-SK' };
const cache = new Map<string, boolean>();

/**
 * True when this device can recognize the course language. On phones only on-device
 * recognition counts, so speech never leaves the device.
 */
export async function speechAvailable(course: string): Promise<boolean> {
  const cached = cache.get(course);
  if (cached !== undefined) return cached;
  let ok = false;
  try {
    if (ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
      if (Platform.OS === 'web') {
        // Browsers do not list supported languages; Chromium-based ones accept both.
        ok = true;
      } else if (ExpoSpeechRecognitionModule.supportsOnDeviceRecognition()) {
        const { installedLocales } = await ExpoSpeechRecognitionModule.getSupportedLocales({});
        const lang = LOCALES[course].slice(0, 2);
        ok = installedLocales.some((l) => l.toLowerCase().startsWith(lang));
      }
    }
  } catch {
    ok = false;
  }
  cache.set(course, ok);
  return ok;
}

export interface Listening {
  /** Resolves with the best transcript, or an empty string when nothing was understood. */
  result: Promise<string>;
  stop: () => void;
}

export async function listen(course: string, onPartial?: (text: string) => void): Promise<Listening | null> {
  const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
  if (!permission.granted) return null;

  let best = '';
  const subs: { remove: () => void }[] = [];
  const result = new Promise<string>((resolve) => {
    const finish = () => {
      subs.forEach((s) => s.remove());
      resolve(best);
    };
    subs.push(
      ExpoSpeechRecognitionModule.addListener('result', (e) => {
        best = e.results[0]?.transcript ?? best;
        onPartial?.(best);
      }),
      ExpoSpeechRecognitionModule.addListener('error', finish),
      ExpoSpeechRecognitionModule.addListener('end', finish),
    );
  });

  ExpoSpeechRecognitionModule.start({
    lang: LOCALES[course],
    interimResults: true,
    maxAlternatives: 1,
    continuous: false,
    requiresOnDeviceRecognition: Platform.OS !== 'web',
    addsPunctuation: false,
  });

  return { result, stop: () => ExpoSpeechRecognitionModule.stop() };
}
