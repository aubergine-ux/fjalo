import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Mascot } from '@/components/Mascot';
import { ProgressBar } from '@/components/ProgressBar';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { contentStatus, ghegIsBeta } from '@/content/status';
import { ACHIEVEMENTS, GOAL_LEVELS, goalReached } from '@/engine/progress';
import { useAppState } from '@/state/hooks';
import { useCourse, usePath, useReviewCounts } from '@/state/selectors';
import { store } from '@/state/store';
import { radius, space, useTheme } from '@/theme';

function Tile({ icon, value, label, color }: { icon: keyof typeof Ionicons.glyphMap; value: string; label: string; color: string }) {
  const theme = useTheme();
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={[styles.tile, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <Ionicons name={icon} size={22} color={color} />
      <T variant="title">{value}</T>
      <T variant="small" muted center>
        {label}
      </T>
    </View>
  );
}

function LinkRow({ icon, label, onPress, testID }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; testID: string }) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.link, { backgroundColor: theme.surface, borderColor: theme.border }]}
    >
      <Ionicons name={icon} size={22} color={theme.primary} />
      <T bold style={{ flex: 1 }}>
        {label}
      </T>
      <Ionicons name="chevron-forward" size={18} color={theme.muted} />
    </Pressable>
  );
}

export default function ProfileScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const streak = useAppState((s) => s.streak);
  const earned = useAppState((s) => s.achievements);
  const bundle = useCourse();
  const path = usePath();
  const counts = useReviewCounts();
  const done = goalReached(streak);
  const dialect = useAppState((s) => s.settings.dialect);
  const status = useMemo(() => (bundle ? contentStatus(bundle) : null), [bundle]);

  return (
    <Screen testID="profile-screen" style={{ gap: space.lg }}>
      <View style={styles.top}>
        <Mascot size={72} mood={streak.streak > 0 ? 'happy' : 'sleepy'} />
        <View style={{ flex: 1 }}>
          <T variant="title" accessibilityRole="header">
            {t('profile.title')}
          </T>
          <T muted>{bundle ? t('profile.learning', { course: t(`course.${bundle.id}`) }) : ''}</T>
        </View>
      </View>

      <View style={styles.tiles}>
        <Tile icon="flame" value={String(streak.streak)} label={t('profile.streak')} color={theme.accent} />
        <Tile icon="flash" value={String(streak.totalXp)} label={t('profile.totalXp')} color={theme.primary} />
        <Tile icon="library" value={String(counts.learned)} label={t('profile.words')} color={theme.correct} />
      </View>

      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <T variant="label" muted>
          {t('home.dailyGoal')}
        </T>
        <View style={styles.row}>
          <ProgressBar value={streak.todayXp / streak.goalXp} color={done ? theme.correct : theme.accent} label={t('home.dailyGoal')} />
          <T bold>
            {streak.todayXp}/{streak.goalXp}
          </T>
        </View>
        <View style={styles.goals} accessibilityRole="radiogroup">
          {GOAL_LEVELS.map((g) => {
            const selected = streak.goalXp === g.xp;
            return (
              <Pressable
                key={g.id}
                testID={`profile-goal-${g.id}`}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`${t(`goal.${g.id}`)}, ${t('goal.xpPerDay', { xp: g.xp })}`}
                onPress={() => store.setGoal(g.xp)}
                style={[styles.goal, { borderColor: selected ? theme.primary : theme.border, backgroundColor: selected ? theme.primarySoft : 'transparent' }]}
              >
                <T variant="small" bold color={selected ? theme.primary : theme.muted}>
                  {t(`goal.${g.id}`)}
                </T>
                <T variant="small" muted>
                  {g.xp}
                </T>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.row}>
          <Ionicons name="snow" size={18} color={theme.primary} />
          <T muted style={{ flex: 1 }}>
            {t('home.freezes', { count: streak.freezes })} {t('profile.freezeHelp')}
          </T>
        </View>
      </View>

      <View>
        <T variant="label" muted style={styles.sectionTitle}>
          {t('profile.trophies')}
        </T>
        <View style={styles.badges}>
          {path
            .filter((s) => !s.unit.optional)
            .map((s) => {
              const got = s.status === 'done';
              return (
                <View
                  key={s.unit.id}
                  accessible
                  accessibilityLabel={`${s.unit.title}: ${got ? t('profile.earned') : t('profile.notEarned')}`}
                  style={[styles.badge, { backgroundColor: got ? theme.accentSoft : theme.surfaceAlt, borderColor: got ? theme.accent : theme.border }]}
                >
                  <Ionicons name="trophy" size={26} color={got ? theme.accent : theme.locked} />
                  <T variant="small" center numberOfLines={2} muted={!got}>
                    {s.unit.title}
                  </T>
                </View>
              );
            })}
        </View>
      </View>

      <View>
        <T variant="label" muted style={styles.sectionTitle}>
          {t('profile.achievements')} ({earned.length}/{ACHIEVEMENTS.length})
        </T>
        <View style={{ gap: space.sm }}>
          {ACHIEVEMENTS.map((a) => {
            const got = earned.includes(a.id);
            return (
              <View
                key={a.id}
                accessible
                accessibilityLabel={`${t(`achievements.${a.id}.title`)}. ${t(`achievements.${a.id}.body`)}. ${got ? t('profile.earned') : t('profile.notEarned')}`}
                style={[styles.achievement, { backgroundColor: theme.surface, borderColor: got ? theme.primary : theme.border, opacity: got ? 1 : 0.6 }]}
              >
                <Ionicons name={got ? 'ribbon' : 'ribbon-outline'} size={24} color={got ? theme.primary : theme.muted} />
                <View style={{ flex: 1 }}>
                  <T bold>{t(`achievements.${a.id}.title`)}</T>
                  <T variant="small" muted>
                    {t(`achievements.${a.id}.body`)}
                  </T>
                </View>
                {got && <Ionicons name="checkmark-circle" size={20} color={theme.correct} />}
              </View>
            );
          })}
        </View>
      </View>

      {status && (
        <View testID="content-status" style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <T variant="label" muted>
            {t('profile.contentTitle')}
          </T>
          <View style={styles.row}>
            <ProgressBar value={status.total ? status.reviewed / status.total : 0} color={theme.correct} height={8} label={t('profile.contentTitle')} />
            <T bold>
              {status.reviewed}/{status.total}
            </T>
          </View>
          <T variant="small" muted>
            {t('profile.contentBody')}
          </T>
          {bundle?.id === 'sq' && dialect === 'gheg' && (
            <T variant="small" muted>
              {ghegIsBeta(status) ? t('profile.ghegBeta', status.gheg) : t('profile.ghegReviewed', status.gheg)}
            </T>
          )}
        </View>
      )}

      <View style={{ gap: space.sm }}>
        <LinkRow testID="open-reference" icon="grid-outline" label={t('reference.title')} onPress={() => router.push('/reference')} />
        <LinkRow testID="open-settings" icon="settings-outline" label={t('settings.title')} onPress={() => router.push('/settings')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  tiles: { flexDirection: 'row', gap: space.md },
  tile: { flex: 1, alignItems: 'center', borderWidth: 1, borderRadius: radius.lg, paddingVertical: space.lg, paddingHorizontal: space.xs, gap: 2 },
  card: { borderWidth: 1, borderRadius: radius.xl, padding: space.lg, gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  goals: { flexDirection: 'row', gap: space.sm },
  goal: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderRadius: radius.md, paddingVertical: space.xs },
  sectionTitle: { marginBottom: space.sm },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  badge: { width: 100, minHeight: 92, alignItems: 'center', justifyContent: 'center', gap: 4, borderWidth: 1.5, borderRadius: radius.lg, padding: space.sm },
  achievement: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: 1.5, borderRadius: radius.lg, padding: space.md },
  link: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, borderWidth: 1, borderRadius: radius.lg, paddingHorizontal: space.lg },
});
