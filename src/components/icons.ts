import { Ionicons } from '@expo/vector-icons';

type Name = keyof typeof Ionicons.glyphMap;

/** Icon names used in course files, mapped to the icon set shipped with the app. */
const SKILL_ICONS: Record<string, Name> = {
  hand: 'hand-left',
  chat: 'chatbubbles',
  person: 'person',
  tag: 'pricetag',
  language: 'language',
  numbers: 'calculator',
  clock: 'time',
  calendar: 'calendar',
  family: 'people',
  home: 'home',
  heart: 'heart',
  food: 'restaurant',
  cafe: 'cafe',
  cart: 'cart',
  travel: 'airplane',
  bus: 'bus',
  map: 'map',
  bed: 'bed',
  sun: 'sunny',
  moon: 'moon',
  book: 'book',
  ear: 'ear',
  briefcase: 'briefcase',
  star: 'star',
};

export function skillIcon(name: string): Name {
  return SKILL_ICONS[name] ?? 'star';
}
