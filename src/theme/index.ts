import { useColorScheme } from 'react-native';
import { useAppState } from '../state/hooks';

export interface Palette {
  dark: boolean;
  bg: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  muted: string;
  border: string;
  primary: string;
  primarySoft: string;
  onPrimary: string;
  accent: string;
  accentSoft: string;
  /** Feedback colours differ in lightness as well as hue, and always come with an icon and a label. */
  correct: string;
  correctSoft: string;
  wrong: string;
  wrongSoft: string;
  ending: string;
  locked: string;
}

export const light: Palette = {
  dark: false,
  bg: '#FBF8F3',
  surface: '#FFFFFF',
  surfaceAlt: '#F3EEE6',
  text: '#2A2233',
  muted: '#6B6275',
  border: '#E4DCD0',
  primary: '#6C3BAA',
  primarySoft: '#EDE3F8',
  onPrimary: '#FFFFFF',
  accent: '#E8912D',
  accentSoft: '#FCEBD3',
  correct: '#0B7A6E',
  correctSoft: '#D9F2EE',
  wrong: '#B93A2F',
  wrongSoft: '#FBE3DF',
  ending: '#C2410C',
  locked: '#CFC7BC',
};

export const dark: Palette = {
  dark: true,
  bg: '#17131C',
  surface: '#221C2A',
  surfaceAlt: '#2C2436',
  text: '#F3EEF8',
  muted: '#A99FB5',
  border: '#3A3046',
  primary: '#B693EC',
  primarySoft: '#35284A',
  onPrimary: '#1B1224',
  accent: '#F2B75C',
  accentSoft: '#43321A',
  correct: '#5AD6C3',
  correctSoft: '#143631',
  wrong: '#FF9485',
  wrongSoft: '#42211D',
  ending: '#FDBA74',
  locked: '#4A4056',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 } as const;
export const font = { small: 13, body: 16, large: 19, title: 24, hero: 32 } as const;

/** Minimum touch target on both platforms. */
export const TOUCH = 48;
/** Lesson content never grows wider than this, on tablets and desktop browsers alike. */
export const CONTENT_WIDTH = 640;
/** Above this width the app shows side navigation instead of bottom tabs. */
export const WIDE = 900;

export function useTheme(): Palette {
  const system = useColorScheme();
  const choice = useAppState((s) => s.settings.theme);
  const scheme = choice === 'system' ? system : choice;
  return scheme === 'dark' ? dark : light;
}
