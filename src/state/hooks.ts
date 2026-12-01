import { useSyncExternalStore } from 'react';
import { store, type AppState } from './store';

export function useAppState<T>(select: (state: AppState) => T): T {
  return useSyncExternalStore(
    store.subscribe,
    () => select(store.getState()),
    () => select(store.getState()),
  );
}
