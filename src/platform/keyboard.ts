import { Platform } from 'react-native';

/**
 * True on devices that are likely to have a physical keyboard: a browser with a
 * mouse or trackpad. Key hints (Enter, option numbers) are shown only there.
 */
export const HAS_KEYBOARD =
  Platform.OS === 'web' &&
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(hover: hover) and (pointer: fine)').matches;
