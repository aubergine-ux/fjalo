import * as SQLite from 'expo-sqlite';
import { dayKey, initialStreak, rollover, type StreakState } from '../src/engine/progress';
import i18n, { initI18n } from '../src/i18n';
import type { StreakWidgetProps } from './StreakWidget';

/** Reads the streak straight from the database, because the widget also runs while the app is closed. */
export async function readStreak(): Promise<StreakState> {
  try {
    const db = await SQLite.openDatabaseAsync('fjalo.db');
    const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM kv WHERE key = ?', ['streak']);
    const stored = row ? { ...initialStreak, ...JSON.parse(row.value) } : initialStreak;
    return rollover(stored, dayKey(new Date()));
  } catch {
    return initialStreak;
  }
}

export function widgetProps(streak: StreakState): StreakWidgetProps {
  initI18n('system');
  return {
    streak: streak.streak,
    todayXp: streak.todayXp,
    goalXp: streak.goalXp,
    labels: {
      streak: i18n.t('widget.streak', { count: streak.streak }),
      goal: i18n.t('widget.goal'),
      done: i18n.t('widget.done'),
    },
  };
}
