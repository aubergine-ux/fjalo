import { router } from 'expo-router';

/** Returns to the tab screens, closing whatever was stacked on top of them. */
export function goHome(): void {
  if (router.canDismiss()) router.dismissAll();
  else router.replace('/');
}
