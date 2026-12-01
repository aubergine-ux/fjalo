import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { Mascot } from '@/components/Mascot';
import { useMotion } from '@/components/motion';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { playEffect } from '@/platform/audio';
import { hapticSuccess } from '@/platform/haptics';
import { goHome } from '@/platform/nav';
import { updateWidget } from '@/platform/widget';
import type { SessionSummary } from '@/state/store';
import { radius, space, useTheme } from '@/theme';
import { whenReady } from '@/state/whenReady';

function Stat({ icon, value, label, color, delay }: { icon: keyof typeof Ionicons.glyphMap; value: string; label: string; color: string; delay: number }) {
  const theme = useTheme();
  const motion = useMotion();
  return (
    <Animated.View
      entering={motion ? FadeInDown.delay(delay).duration(300) : undefined}
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={[styles.stat, { backgroundColor: theme.surface, borderColor: color }]}
    >
      <Ionicons name={icon} size={22} color={color} />
      <T variant="title">{value}</T>
      <T variant="small" muted center>
        {label}
      </T>
    </Animated.View>
  );
}

function CompleteScreen() {
  const params = useLocalSearchParams<{ summary: string; kind?: string }>();
  const theme = useTheme();
  const motion = useMotion();
  const { t } = useTranslation();
  const summary: SessionSummary = JSON.parse(params.summary ?? '{}');

  useEffect(() => {
    playEffect('complete');
    hapticSuccess();
    updateWidget();
  }, []);

  const perfect = summary.accuracy === 1;
  const title = summary.unitCompleted
    ? t('complete.unitDone')
    : perfect
      ? t('complete.perfect')
      : params.kind === 'lesson'
        ? t('complete.lessonDone')
        : t('complete.practiceDone');

  return (
    <Screen
      testID="complete-screen"
      style={styles.body}
      footer={<Button testID="complete-continue" label={t('lesson.continue')} onPress={goHome} />}
    >
      <Animated.View entering={motion ? ZoomIn.duration(350) : undefined}>
        <Mascot mood="cheer" size={170} label={t('mascot.cheer')} />
      </Animated.View>
      <T variant="hero" center accessibilityRole="header">
        {title}
      </T>
      {summary.unitCompleted && (
        <View style={[styles.banner, { backgroundColor: theme.accentSoft }]}>
          <Ionicons name="trophy" size={22} color={theme.accent} />
          <T bold>{t('complete.trophy')}</T>
        </View>
      )}
      <View style={styles.stats}>
        <Stat icon="flash" value={`+${summary.xp}`} label={t('complete.xp')} color={theme.accent} delay={100} />
        <Stat icon="locate" value={`${Math.round((summary.accuracy ?? 1) * 100)}%`} label={t('complete.accuracy')} color={theme.correct} delay={200} />
        <Stat icon="flame" value={String(summary.streak)} label={t('complete.streak', { count: summary.streak })} color={theme.primary} delay={300} />
      </View>
      {summary.goalJustReached && (
        <View style={[styles.banner, { backgroundColor: theme.correctSoft }]}>
          <Ionicons name="checkmark-done" size={22} color={theme.correct} />
          <T bold>{t('complete.goalReached')}</T>
        </View>
      )}
      {(summary.achievements ?? []).map((id) => (
        <View key={id} style={[styles.banner, { backgroundColor: theme.primarySoft }]}>
          <Ionicons name="ribbon" size={22} color={theme.primary} />
          <View style={{ flex: 1 }}>
            <T bold>{t(`achievements.${id}.title`)}</T>
            <T variant="small" muted>
              {t(`achievements.${id}.body`)}
            </T>
          </View>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { alignItems: 'center', gap: space.lg, paddingTop: space.xl },
  stats: { flexDirection: 'row', gap: space.md, alignSelf: 'stretch' },
  stat: { flex: 1, alignItems: 'center', gap: 2, borderWidth: 2, borderRadius: radius.lg, paddingVertical: space.lg, paddingHorizontal: space.xs },
  banner: { flexDirection: 'row', alignItems: 'center', gap: space.md, alignSelf: 'stretch', borderRadius: radius.lg, padding: space.lg },
});

export default whenReady(CompleteScreen);
