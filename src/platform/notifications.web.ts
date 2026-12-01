import i18n from '../i18n';
import { dayKey } from '../engine/progress';
import { store } from '../state/store';

const MESSAGE_COUNT = 7;
let timer: ReturnType<typeof setTimeout> | null = null;

function supported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

/** Asks the browser for permission. Only ever called when the learner switches reminders on. */
export async function requestReminderPermission(): Promise<boolean> {
  if (!supported()) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  return (await Notification.requestPermission()) === 'granted';
}

async function show(): Promise<void> {
  const { streak } = store.getState();
  // No reminder when today's lesson is already done.
  if (streak.lastActiveDay === dayKey(new Date())) return;
  const title = i18n.t('reminder.title');
  const body = i18n.t(`reminder.messages.${new Date().getDay() % MESSAGE_COUNT}`);
  const options = { body, tag: 'fjalo-reminder', icon: 'icon-192.png' };
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration) await registration.showNotification(title, options);
    else new Notification(title, options);
  } catch {
    // Some browsers refuse notifications outside a service worker; nothing more to do.
  }
}

/**
 * Browsers cannot schedule a notification for later on their own, so the reminder
 * is shown at the chosen time while Fjalo is open in a tab or running as an installed app.
 */
export async function syncReminder(): Promise<void> {
  if (timer) clearTimeout(timer);
  timer = null;
  const { reminderEnabled, reminderHour, reminderMinute } = store.getState().settings;
  if (!reminderEnabled || !supported() || Notification.permission !== 'granted') return;

  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), reminderHour, reminderMinute, 0);
  if (next.getTime() <= now.getTime()) next.setDate(next.getDate() + 1);
  timer = setTimeout(async () => {
    await show();
    syncReminder();
  }, Math.min(next.getTime() - now.getTime(), 2 ** 31 - 1));
}
