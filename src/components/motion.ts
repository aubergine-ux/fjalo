import { useReducedMotion } from 'react-native-reanimated';
import { useAppState } from '../state/hooks';

/** False when the learner turned animations off or the system asks for reduced motion. */
export function useMotion(): boolean {
  const reduced = useReducedMotion();
  const enabled = useAppState((s) => s.settings.animations);
  return enabled && !reduced;
}
