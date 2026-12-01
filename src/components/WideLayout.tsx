import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { goalReached } from '../engine/progress';
import { useAppState } from '../state/hooks';
import { useReviewCounts } from '../state/selectors';
import { radius, space, useTheme } from '../theme';
import { Button } from './Button';
import { Mascot } from './Mascot';
import { ProgressBar } from './ProgressBar';
import { T } from './Text';

interface NavProps {
  state: { index: number; routes: { key: string; name: string }[] };
  descriptors: Record<string, { options: { title?: string } }>;
  navigateToTab: (routeKey: string) => void;
  icons: Record<string, keyof typeof Ionicons.glyphMap>;
}

/** Side navigation shown instead of the bottom tab bar on wide screens. */
export function SideNav({ state, descriptors, navigateToTab, icons }: NavProps) {
  const theme = useTheme();
  return (
    <View accessibilityRole="tablist" style={[styles.nav, { backgroundColor: theme.surface, borderRightColor: theme.border }]}>
      <View style={styles.brand}>
        <Mascot size={44} />
        <T variant="title" color={theme.primary}>
          Fjalo
        </T>
      </View>
      {state.routes.map((route, i) => {
        const active = state.index === i;
        const title = descriptors[route.key].options.title ?? route.name;
        return (
          <Pressable
            key={route.key}
            testID={`tab-${route.name === 'index' ? 'learn' : route.name}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={title}
            onPress={() => navigateToTab(route.key)}
            style={[styles.navItem, { backgroundColor: active ? theme.primarySoft : 'transparent' }]}
          >
            <Ionicons name={icons[route.name] ?? 'ellipse'} size={22} color={active ? theme.primary : theme.muted} />
            <T bold color={active ? theme.primary : theme.muted}>
              {title}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Streak, daily goal and words due, shown beside the content on large screens. */
export function SidePanel() {
  const theme = useTheme();
  const { t } = useTranslation();
  const streak = useAppState((s) => s.streak);
  const counts = useReviewCounts();
  const done = goalReached(streak);
  return (
    <View style={[styles.panel, { borderLeftColor: theme.border }]} testID="side-panel">
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <View style={styles.row}>
          <Ionicons name="flame" size={26} color={streak.streak > 0 ? theme.accent : theme.locked} />
          <T variant="title">{t('home.streakDays', { count: streak.streak })}</T>
        </View>
        <T variant="small" muted>
          {t('home.freezes', { count: streak.freezes })}
        </T>
      </View>
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <T variant="label" muted>
          {t('home.dailyGoal')}
        </T>
        <View style={styles.row}>
          <ProgressBar value={streak.todayXp / streak.goalXp} color={done ? theme.correct : theme.accent} />
          <T bold>
            {Math.min(streak.todayXp, streak.goalXp)}/{streak.goalXp}
          </T>
        </View>
        <T variant="small" muted>
          {done ? t('home.goalDone') : t('home.goalLeft', { count: streak.goalXp - streak.todayXp })}
        </T>
      </View>
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <T variant="label" muted>
          {t('review.title')}
        </T>
        <T variant="title">{t('review.dueCount', { count: counts.due })}</T>
        <Button
          kind="secondary"
          label={t('review.start')}
          disabled={counts.due === 0}
          onPress={() => router.push({ pathname: '/session', params: { kind: 'review' } })}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  nav: { width: 232, borderRightWidth: 1, padding: space.lg, gap: space.xs },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingBottom: space.xl },
  navItem: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48, borderRadius: radius.md, paddingHorizontal: space.md },
  panel: { width: 320, borderLeftWidth: 1, padding: space.lg, gap: space.lg },
  card: { borderWidth: 1, borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
