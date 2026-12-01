import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { store } from '../state/store';

const enabled = () => Platform.OS !== 'web' && store.getState().settings.haptics;

export function hapticSuccess(): void {
  if (enabled()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

export function hapticError(): void {
  if (enabled()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
}

export function hapticTap(): void {
  if (enabled()) Haptics.selectionAsync().catch(() => {});
}
