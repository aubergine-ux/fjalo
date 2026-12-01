import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { skillIcon } from '@/components/icons';
import { ProgressBar } from '@/components/ProgressBar';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import type { CheckpointNode, SkillNode, UnitSection } from '@/engine/path';
import { goalReached } from '@/engine/progress';
import { useAppState } from '@/state/hooks';
import { useCourse, usePath } from '@/state/selectors';
import { radius, space, useTheme } from '@/theme';

/** Horizontal offsets that make the path wander like a mountain trail. */
const TRAIL = [0, 56, 84, 56, 0, -56, -84, -56];

function Header() {
  const theme = useTheme();
  const { t } = useTranslation();
  const bundle = useCourse();
  const streak = useAppState((s) => s.streak);
  const dialect = useAppState((s) => s.settings.dialect);
  const done = goalReached(streak);
  return (
    <View style={styles.header}>
      <Pressable
        testID="course-switch"
        accessibilityRole="button"
        accessibilityLabel={t('home.switchCourse', { course: bundle ? t(`course.${bundle.id}`) : '' })}
        onPress={() => router.push('/onboarding?step=course')}
        style={[styles.pill, { backgroundColor: theme.surface, borderColor: theme.border }]}
      >
        <T bold>{bundle ? t(`course.${bundle.id}`) : ''}</T>
        {bundle?.id === 'sq' && dialect === 'gheg' && (
          <View style={[styles.beta, { backgroundColor: theme.accentSoft }]}>
            <T variant="small" bold color={theme.dark ? theme.accent : '#7A4A0E'}>
              {t('dialect.short.gheg')} · {t('dialect.beta')}
            </T>
          </View>
        )}
        <Ionicons name="chevron-down" size={16} color={theme.muted} />
      </Pressable>
      <View style={styles.headerRight}>
        <View
          testID="streak-count"
          accessible
          accessibilityLabel={t('home.streakDays', { count: streak.streak })}
          style={[styles.pill, { backgroundColor: theme.surface, borderColor: theme.border }]}
        >
          <Ionicons name="flame" size={18} color={streak.streak > 0 ? theme.accent : theme.locked} />
          <T bold>{streak.streak}</T>
        </View>
        <View
          accessible
          accessibilityLabel={t('home.goalProgress', { xp: streak.todayXp, goal: streak.goalXp })}
          style={[styles.pill, { backgroundColor: theme.surface, borderColor: done ? theme.correct : theme.border }]}
        >
          <Ionicons name={done ? 'checkmark-circle' : 'flash'} size={18} color={done ? theme.correct : theme.accent} />
          <T bold>
            {streak.todayXp}/{streak.goalXp}
          </T>
        </View>
      </View>
    </View>
  );
}

function Node({ node, offset }: { node: SkillNode | CheckpointNode; offset: number }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const locked = node.status === 'locked';
  const done = node.status === 'done';
  const isSkill = node.kind === 'skill';
  const title = isSkill ? node.title : t('home.checkpoint');
  const fill = locked ? theme.surfaceAlt : done ? theme.accent : isSkill ? theme.primary : theme.correct;
  const iconColor = locked ? theme.muted : done ? '#3B2500' : theme.onPrimary;
  const status = locked
    ? t('home.locked')
    : isSkill
      ? t('home.lessonsDone', { done: node.lessonsDone, total: node.lessonsTotal })
      : done
        ? t('home.passed')
        : t('home.ready');

  const open = () => {
    if (isSkill) router.push({ pathname: '/skill/[id]', params: { id: node.id } });
    else router.push({ pathname: '/session', params: { kind: 'checkpoint', id: node.unit } });
  };

  return (
    <View style={[styles.node, { transform: [{ translateX: offset }] }]}>
      <Pressable
        testID={`node-${node.id}`}
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${status}`}
        accessibilityState={{ disabled: locked }}
        disabled={locked}
        onPress={open}
        style={({ pressed }) => [
          styles.tile,
          { backgroundColor: fill, borderColor: locked ? theme.border : fill, opacity: pressed ? 0.85 : 1 },
          !isSkill && styles.checkpoint,
        ]}
      >
        <Ionicons
          name={locked ? 'lock-closed' : isSkill ? (done ? 'checkmark' : skillIcon(node.icon)) : done ? 'trophy' : 'flag'}
          size={32}
          color={iconColor}
        />
      </Pressable>
      <T bold center muted={locked} numberOfLines={2} style={styles.nodeLabel}>
        {title}
      </T>
      {isSkill && !locked && (
        <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {Array.from({ length: node.lessonsTotal }, (_, i) => (
            <View key={i} style={[styles.dot, { backgroundColor: i < node.lessonsDone ? theme.accent : theme.border }]} />
          ))}
        </View>
      )}
    </View>
  );
}

function Unit({ section, trailStart }: { section: UnitSection; trailStart: number }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const locked = section.status === 'locked';
  return (
    <View style={styles.unit}>
      <View
        style={[styles.unitCard, { backgroundColor: locked ? theme.surfaceAlt : theme.primarySoft, borderColor: theme.border }]}
        accessible
        accessibilityRole="header"
        accessibilityLabel={`${t('home.unit', { n: section.index + 1 })}: ${section.unit.title}. ${section.unit.description}`}
      >
        <View style={styles.unitTop}>
          <T variant="label" color={locked ? theme.muted : theme.primary}>
            {section.unit.optional ? t('home.optionalUnit') : t('home.unit', { n: section.index + 1 })}
          </T>
          {section.status === 'done' && <Ionicons name="trophy" size={18} color={theme.accent} />}
        </View>
        <T variant="title">{section.unit.title}</T>
        <T muted>{section.unit.description}</T>
        {!locked && (
          <View style={styles.unitProgress}>
            <ProgressBar value={section.lessonsTotal ? section.lessonsDone / section.lessonsTotal : 0} height={8} color={theme.accent} />
            <T variant="small" muted>
              {section.lessonsDone}/{section.lessonsTotal}
            </T>
          </View>
        )}
      </View>
      {section.nodes.map((node, i) => (
        <Node key={node.id} node={node} offset={TRAIL[(trailStart + i) % TRAIL.length]} />
      ))}
    </View>
  );
}

export default function LearnScreen() {
  const path = usePath();
  let trail = 0;
  return (
    <Screen testID="learn-screen">
      <Header />
      {path.map((section) => {
        const start = trail;
        trail += section.nodes.length;
        return <Unit key={section.unit.id} section={section} trailStart={start} />;
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.lg, gap: space.sm },
  headerRight: { flexDirection: 'row', gap: space.sm },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    minHeight: 40,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1.5,
  },
  beta: { borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 1 },
  unit: { gap: space.xl, marginBottom: space.xxl },
  unitCard: { borderRadius: radius.xl, borderWidth: 1, padding: space.lg, gap: space.xs },
  unitTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  unitProgress: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.sm },
  node: { alignItems: 'center', gap: space.xs },
  tile: {
    width: 84,
    height: 84,
    borderRadius: 26,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-4deg' }],
  },
  checkpoint: { borderRadius: 42, transform: [] },
  nodeLabel: { maxWidth: 180 },
  dots: { flexDirection: 'row', gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
