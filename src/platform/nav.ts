import { router } from 'expo-router';

/** Returns to the tab screens, closing whatever was stacked on top of them. */
export function goHome(): void {
  if (router.canDismiss()) router.dismissAll();
  // Also settles the address bar in the browser, where dismissing alone can leave a stale URL.
  router.replace('/');
}
