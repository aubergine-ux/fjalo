import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { Mascot } from '@/components/Mascot';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { COURSE_IDS } from '@/content';
import type { CourseId } from '@/content/types';
import { GOAL_LEVELS } from '@/engine/progress';
import { goHome } from '@/platform/nav';
import { useAppState } from '@/state/hooks';
import { store } from '@/state/store';
import { radius, space, useTheme } from '@/theme';
import { whenReady } from '@/state/whenReady';

type Step = 'welcome' | 'course' | 'goal';

function Choice({ title, body, selected, onPress, testID, right }: { title: string; body?: string; selected: boolean; onPress: () => void; testID: string; right?: string }) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={[title, body, right].filter(Boolean).join('. ')}
      onPress={onPress}
      style={[
        styles.choice,
        { backgroundColor: selected ? theme.primarySoft : theme.surface, borderColor: selected ? theme.primary : theme.border },
      ]}
    >
      <View style={{ flex: 1 }}>
        <T variant="large" bold>
          {title}
        </T>
        {body && <T muted>{body}</T>}
      </View>
      {right && <T muted>{right}</T>}
      <Ionicons name={selected ? 'radio-button-on' : 'radio-button-off'} size={24} color={selected ? theme.primary : theme.muted} />
    </Pressable>
  );
}

function Onboarding() {
  const params = useLocalSearchParams<{ step?: Step }>();
  const { t } = useTranslation();
  const settings = useAppState((s) => s.settings);
  const goalXp = useAppState((s) => s.streak.goalXp);
  const switching = params.step === 'course';
  const [step, setStep] = useState<Step>(params.step ?? 'welcome');
  const [course, setCourse] = useState<CourseId | null>(settings.course);
  const [goal, setGoal] = useState(goalXp);

  const finish = async () => {
    if (!course) return;
    await store.setGoal(goal);
    await store.startCourse(course);
    if (course === 'sq' && !store.getState().settings.dialectChosen) router.replace('/dialect');
    else goHome();
  };

  const chooseCourse = async () => {
    if (!course) return;
    if (!switching) return setStep('goal');
    await store.startCourse(course);
    if (course === 'sq' && !store.getState().settings.dialectChosen) router.replace('/dialect');
    else goHome();
  };

  if (step === 'welcome') {
    return (
      <Screen
        testID="onboarding-welcome"
        style={styles.center}
        footer={<Button testID="onboarding-start" label={t('onboarding.start')} onPress={() => setStep('course')} />}
      >
        <Mascot size={200} label={t('mascot.hello')} />
        <T variant="hero" center accessibilityRole="header">
          Fjalo
        </T>
        <T variant="large" center muted>
          {t('onboarding.tagline')}
        </T>
        <T center muted>
          {t('onboarding.mascot')}
        </T>
      </Screen>
    );
  }

  if (step === 'course') {
    return (
      <Screen
        testID="onboarding-course"
        footer={<Button testID="onboarding-next" label={t('common.continue')} disabled={!course} onPress={chooseCourse} />}
      >
        <T variant="title" accessibilityRole="header" style={styles.heading}>
          {t('onboarding.chooseCourse')}
        </T>
        <View accessibilityRole="radiogroup" style={styles.list}>
          {COURSE_IDS.map((id) => (
            <Choice
              key={id}
              testID={`course-${id}`}
              title={t(`course.${id}`)}
              body={t(`course.${id}Body`)}
              selected={course === id}
              onPress={() => setCourse(id)}
            />
          ))}
        </View>
        <T muted style={{ marginTop: space.lg }}>
          {t('onboarding.bothCourses')}
        </T>
      </Screen>
    );
  }

  return (
    <Screen testID="onboarding-goal" footer={<Button testID="onboarding-done" label={t('onboarding.begin')} onPress={finish} />}>
      <T variant="title" accessibilityRole="header" style={styles.heading}>
        {t('onboarding.chooseGoal')}
      </T>
      <View accessibilityRole="radiogroup" style={styles.list}>
        {GOAL_LEVELS.map((g) => (
          <Choice
            key={g.id}
            testID={`goal-${g.id}`}
            title={t(`goal.${g.id}`)}
            right={t('goal.xpPerDay', { xp: g.xp })}
            selected={goal === g.xp}
            onPress={() => setGoal(g.xp)}
          />
        ))}
      </View>
      <T muted style={{ marginTop: space.lg }}>
        {t('onboarding.goalNote')}
      </T>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', gap: space.md, flexGrow: 1, paddingTop: space.xxl },
  heading: { marginBottom: space.lg, marginTop: space.lg },
  list: { gap: space.md },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 72,
    borderWidth: 2,
    borderRadius: radius.lg,
    padding: space.lg,
  },
});

export default whenReady(Onboarding);
