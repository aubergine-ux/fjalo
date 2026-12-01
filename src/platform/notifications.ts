import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import i18n from '../i18n';
import { store } from '../state/store';

const CHANNEL = 'reminders';
/** Number of rotating reminder texts in the locale files (reminder.messages.0 ...). */
const MESSAGE_COUNT = 7;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export async function requestReminderPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

/**
 * Schedules one local notification per weekday at the chosen time, each with a
 * different message, or clears them when reminders are off. Nothing is sent to a server.
 */
export async function syncReminder(): Promise<void> {
  const { reminderEnabled, reminderHour, reminderMinute } = store.getState().settings;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!reminderEnabled) return;
    const permission = await Notifications.getPermissionsAsync();
    if (!permission.granted) return;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: i18n.t('reminder.channel'),
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    for (let weekday = 1; weekday <= 7; weekday++) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: i18n.t('reminder.title'),
          body: i18n.t(`reminder.messages.${(weekday - 1) % MESSAGE_COUNT}`),
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          weekday,
          hour: reminderHour,
          minute: reminderMinute,
          channelId: CHANNEL,
        },
      });
    }
  } catch {
    // Reminders are optional; a failure here must not block the app.
  }
}
