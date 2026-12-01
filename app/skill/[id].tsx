import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { skillIcon } from '@/components/icons';
import { T } from '@/components/Text';
import { useAppState } from '@/state/hooks';
import { useCourse } from '@/state/selectors';
import { CONTENT_WIDTH, radius, space, useTheme } from '@/theme';
import { whenReady } from '@/state/whenReady';

/** Bottom sheet shown when a skill on the path is tapped. */
function SkillSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const bundle = useCourse();
  const lessons = useAppState((s) => s.lessons);
  const skill = bundle?.skills[id];
  if (!bundle || !skill) return null;

  const done = skill.lessons.filter((l) => lessons[l]?.done).length;
  const total = skill.lessons.length;
  const next = skill.lessons.find((l) => !lessons[l]?.done) ?? skill.lessons[0];
  const tip = skill.tip ? bundle.tips[skill.tip] : undefined;
  const firstTime = done === 0;

  const start = () => {
    router.back();
    router.push({
      pathname: '/session',
      params: { kind: 'lesson', id: next, ...(tip && firstTime ? { tip: tip.id } : {}) },
    });
  };

  return (
    <View style={styles.backdrop}>
      <Pressable style={StyleSheet.absoluteFill} accessibilityLabel={t('common.close')} onPress={() => router.back()} />
      <View
        testID="skill-sheet"
        accessibilityViewIsModal
        style={[styles.sheet, { backgroundColor: theme.surface, paddingBottom: insets.bottom + space.xl }]}
      >
        <View style={styles.head}>
          <View style={[styles.icon, { backgroundColor: theme.primarySoft }]}>
            <Ionicons name={skillIcon(skill.icon)} size={28} color={theme.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <T variant="title" accessibilityRole="header">
              {skill.title}
            </T>
            <T muted>{done === total ? t('skill.allDone') : t('skill.lessonOf', { n: done + 1, total })}</T>
          </View>
        </View>
        {tip && (
          <Button
            testID="skill-tip"
            kind="secondary"
            icon="bulb-outline"
            label={t('skill.readTip', { title: tip.title })}
            onPress={() => {
              router.back();
              router.push({ pathname: '/tip/[id]', params: { id: tip.id } });
            }}
          />
        )}
        <Button testID="skill-start" label={done === total ? t('skill.practiceAgain') : t('skill.start')} onPress={start} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    width: '100%',
    maxWidth: CONTENT_WIDTH,
    alignSelf: 'center',
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: space.xl,
    gap: space.md,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.sm },
  icon: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});

export default whenReady(SkillSheet);
