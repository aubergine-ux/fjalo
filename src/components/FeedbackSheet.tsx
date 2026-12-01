import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import type { CheckResult } from '../engine/check';
import { radius, space, useTheme } from '../theme';
import { AudioButtons } from './AudioButtons';
import { Button } from './Button';
import { useMotion } from './motion';
import { T } from './Text';

export interface FeedbackDetails {
  /** The full correct sentence. */
  solution: string;
  translation?: string;
  audio?: string;
  /** Grammar or usage notes for the words involved. */
  notes: string[];
  /** The other dialect's form, in "show both" mode or when the learner used it. */
  otherDialect?: { label: string; text: string };
}

interface Props {
  result: CheckResult;
  details: FeedbackDetails;
  onContinue: () => void;
  bottomInset: number;
  shortcut?: string;
}

export function FeedbackSheet({ result, details, onContinue, bottomInset, shortcut }: Props) {
  const theme = useTheme();
  const motion = useMotion();
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);

  const ok = result.correct;
  const tone = ok ? theme.correct : theme.wrong;
  const bg = ok ? theme.correctSoft : theme.wrongSoft;

  const hasMore = !!result.explanation || details.notes.length > 0 || !!details.translation;

  const swipe = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetY([-12, 12])
    .onEnd((e) => {
      if (e.translationY < -24 && hasMore) setExpanded(true);
      if (e.translationY > 24) setExpanded(false);
    });

  const title = ok
    ? {
        exact: t('feedback.correct'),
        alternative: t('feedback.correct'),
        diacritics: t('feedback.correctSpelling'),
        typo: t('feedback.correctTypo'),
        other_dialect: t('feedback.correctOtherDialect'),
        wrong: '',
      }[result.verdict]
    : t('feedback.wrong');

  const showSolution = !ok || result.verdict === 'alternative' || result.verdict === 'other_dialect';

  return (
    <GestureDetector gesture={swipe}>
      <Animated.View
        entering={motion ? SlideInDown.duration(180) : undefined}
        testID={ok ? 'feedback-correct' : 'feedback-wrong'}
        accessibilityLiveRegion="assertive"
        style={[styles.sheet, { backgroundColor: bg, borderColor: tone, paddingBottom: bottomInset + space.lg }]}
      >
        {hasMore && (
          <Pressable
            testID="feedback-expand"
            accessibilityRole="button"
            accessibilityLabel={expanded ? t('feedback.hideWhy') : t('feedback.showWhy')}
            accessibilityState={{ expanded }}
            onPress={() => setExpanded((e) => !e)}
            style={styles.handleArea}
          >
            <View style={[styles.handle, { backgroundColor: tone }]} />
          </Pressable>
        )}
        <View style={styles.header}>
          <Ionicons name={ok ? 'checkmark-circle' : 'close-circle'} size={30} color={tone} />
          <T variant="large" bold color={tone} style={styles.flex} testID="feedback-title">
            {title}
          </T>
          <AudioButtons audio={details.audio} />
        </View>

        {result.diff && (
          <T variant="large" testID="feedback-spelling">
            {result.diff.map((d, i) => (
              <T
                key={i}
                variant="large"
                bold={d.changed}
                color={d.changed ? tone : undefined}
                style={d.changed ? { textDecorationLine: 'underline' } : undefined}
              >
                {d.text}
                {i < result.diff!.length - 1 ? ' ' : ''}
              </T>
            ))}
          </T>
        )}

        {showSolution && (
          <View>
            <T variant="small" bold color={tone}>
              {ok ? t('feedback.alsoCorrect') : t('feedback.correctAnswer')}
            </T>
            <T variant="large" testID="feedback-solution">
              {details.solution}
            </T>
          </View>
        )}

        {details.otherDialect && (
          <View>
            <T variant="small" bold color={tone}>
              {details.otherDialect.label}
            </T>
            <T>{details.otherDialect.text}</T>
          </View>
        )}

        {!ok && result.explanation && !expanded && (
          <T numberOfLines={2} testID="feedback-explanation">
            {result.explanation}
          </T>
        )}

        {expanded && (
          <ScrollView style={styles.more} contentContainerStyle={{ gap: space.sm }}>
            {result.explanation && <T testID="feedback-explanation">{result.explanation}</T>}
            {details.translation && <T muted>{details.translation}</T>}
            {details.notes.map((n, i) => (
              <View key={i} style={styles.note}>
                <Ionicons name="bulb-outline" size={16} color={tone} style={{ marginTop: 3 }} />
                <T style={styles.flex}>{n}</T>
              </View>
            ))}
          </ScrollView>
        )}

        {hasMore && !expanded && (
          <T variant="small" muted>
            {t('feedback.swipeUp')}
          </T>
        )}

        <Button testID="continue-button" label={t('lesson.continue')} kind={ok ? 'correct' : 'wrong'} onPress={onContinue} shortcut={shortcut} />
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  sheet: {
    borderTopWidth: 2,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    gap: space.md,
  },
  handleArea: { alignItems: 'center', paddingVertical: space.sm, minHeight: 28 },
  handle: { width: 44, height: 5, borderRadius: 3, opacity: 0.5 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
  more: { maxHeight: 220 },
  note: { flexDirection: 'row', gap: space.sm },
});
