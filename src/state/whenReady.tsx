import type { ComponentType } from 'react';
import { useAppState } from './hooks';

/**
 * Holds a screen back until saved progress has been loaded. The navigator itself
 * mounts straight away, so a link that opens the app on an inner screen is kept.
 */
export function whenReady<P extends object>(Screen: ComponentType<P>): ComponentType<P> {
  function Ready(props: P) {
    const ready = useAppState((s) => s.ready);
    return ready ? <Screen {...props} /> : null;
  }
  Ready.displayName = `whenReady(${Screen.displayName ?? Screen.name})`;
  return Ready;
}
