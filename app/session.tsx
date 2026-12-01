import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { FeedbackSheet, type FeedbackDetails } from '@/components/FeedbackSheet';
import { Mascot } from '@/components/Mascot';
import { ProgressBar } from '@/components/ProgressBar';
import { T } from '@/components/Text';
import { TipCard } from '@/components/TipCard';
import { getCourse, hasAudio } from '@/content';
import type { CourseBundle, ExerciseSpec, GrammarTip, Sentence, Word } from '@/content/types';
import type { CheckResult, Verdict } from '@/engine/check';
import { evaluate, solutionText } from '@/engine/evaluate';
import { accuracy, answer, current, isFinished, progress, skip, startSession, type Session } from '@/engine/lesson';
import { checkpointId, checkpointSession, practiceSession } from '@/engine/path';
import { resolveExercise } from '@/engine/resolve';
import { ExerciseView } from '@/exercises/ExerciseView';
import { playEffect, stopItem } from '@/platform/audio';
import { hapticError, hapticSuccess } from '@/platform/haptics';
import { HAS_KEYBOARD } from '@/platform/keyboard';
import { useLessonKeys } from '@/platform/keys';
import { speechAvailable } from '@/platform/speech';
import { useAppState } from '@/state/hooks';
import { store, type ExerciseOutcome, type SessionResult } from '@/state/store';
import { CONTENT_WIDTH, space, TOUCH, useTheme } from '@/theme';
import { whenReady } from '@/state/whenReady';

type Kind = 'lesson' | 'review' | 'weak' | 'checkpoint';

function buildSpecs(kind: Kind, id: string | undefined): ExerciseSpec[] {
  const { settings, cards, lessons } = store.getState();
  if (!settings.course) return [];
  const bundle = getCourse(settings.course);
  const now = Date.now();
  if (kind === 'lesson') return id ? (bundle.lessons[id]?.exercises ?? []) : [];
  if (kind === 'checkpoint') return id ? checkpointSession(bundle, id, now) : [];
  return practiceSession(kind, bundle, cards, lessons, settings.dialect, now);
}

/** Tip cards for Gheg patterns that appear in this lesson and that the learner has not met yet. */
function patternTips(bundle: CourseBundle, specs: ExerciseSpec[], seen: string[], labels: [string, string, string]): GrammarTip[] {
  const found: string[] = [];
  for (const spec of specs) {
    const ids = spec.type === 'match' ? spec.words : [spec.item];
    for (const id of ids) {
      const item = bundle.sentences[id] ?? bundle.words[id];
      for (const pattern of item?.gheg?.patterns ?? []) {
        if (!seen.includes(pattern) && !found.includes(pattern) && bundle.patterns[pattern]) found.push(pattern);
      }
    }
  }
  return found.slice(0, 2).map((id) => {
    const p = bundle.patterns[id];
    return {
      id,
      title: p.title,
      blocks: [{ p: p.summary }, { table: { head: labels, rows: p.examples.map((e) => [e.standard, e.gheg, e.en]) } }],
      review: { status: 'draft' },
    };
  });
}

function SessionScreen() {
  const params = useLocalSearchParams<{ kind?: Kind; id?: string; tip?: string }>();
  const kind: Kind = params.kind ?? 'lesson';
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const settings = useAppState((s) => s.settings);
  const course = settings.course ?? 'sq';
  const bundle = getCourse(course);

  const [specs] = useState(() => buildSpecs(kind, params.id));
  const [session, setSession] = useState<Session>(() => startSession(specs));
  const [speechOk, setSpeechOk] = useState<boolean | null>(null);
  const [tips] = useState<GrammarTip[]>(() => {
    const grammar = params.tip && bundle.tips[params.tip] ? [bundle.tips[params.tip]] : [];
    const wantsDialect = kind === 'lesson' && course === 'sq' && (settings.dialect === 'gheg' || settings.showBothDialects);
    const dialect = wantsDialect
      ? patternTips(bundle, specs, settings.seenPatterns, [t('dialect.short.standard'), t('dialect.short.gheg'), t('reference.meaning')])
      : [];
    return [...grammar, ...dialect];
  });
  const [tipIndex, setTipIndex] = useState(0);
  const tip = tips[tipIndex];
  const [phase, setPhase] = useState<'tip' | 'answer' | 'feedback'>(tips.length ? 'tip' : 'answer');
  const [value, setValueState] = useState('');
  // Enter can arrive before the last keystroke has re-rendered, so checking reads the newest text from a ref.
  const latestValue = useRef('');
  const setValue = useCallback((next: string) => {
    latestValue.current = next;
    setValueState(next);
  }, []);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [pressed, setPressed] = useState<{ n: number; at: number }>();
  const cardsByIndex = useRef<Record<number, string[]>>({});

  useEffect(() => {
    let alive = true;
    const wanted = settings.speaking && specs.some((s) => s.type === 'speak');
    if (!wanted) setSpeechOk(false);
    else speechAvailable(course).then((ok) => alive && setSpeechOk(ok));
    return () => {
      alive = false;
      stopItem();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const head = current(session);
  const exercise = useMemo(() => {
    if (!head) return null;
    const resolved = resolveExercise(head.spec, {
      bundle,
      dialect: settings.dialect,
      hasAudio: (key) => settings.listening && hasAudio(key),
    });
    cardsByIndex.current[head.index] = resolved.cards;
    return resolved;
    // Resolve again only when a different exercise (or a retry) comes up.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [head?.index, head?.attempts]);

  const finish = useCallback(
    async (final: Session) => {
      setSaving(true);
      const outcomes: ExerciseOutcome[] = final.outcomes.map((o) => ({
        cards: cardsByIndex.current[o.index] ?? [],
        verdict: o.first,
        attempts: o.attempts,
      }));
      const payload: SessionResult = {
        kind: kind === 'weak' ? 'review' : kind,
        course,
        lessonId: kind === 'lesson' ? params.id : kind === 'checkpoint' && params.id ? checkpointId(params.id) : undefined,
        unitId: kind === 'checkpoint' ? params.id : undefined,
        outcomes,
        mistakes: final.mistakes,
        accuracy: accuracy(final),
      };
      const summary = await store.finishSession(payload);
      router.replace({ pathname: '/complete', params: { summary: JSON.stringify(summary), kind } });
    },
    [course, kind, params.id],
  );

  const advance = useCallback(
    (verdict: Verdict) => {
      const next = answer(session, verdict);
      setValue('');
      setResult(null);
      setPhase('answer');
      setSession(next);
      if (isFinished(next)) finish(next);
    },
    [finish, session, setValue],
  );

  // Speaking exercises are dropped when the device cannot recognize the language.
  useEffect(() => {
    if (phase !== 'tip' && exercise?.kind === 'speak' && speechOk === false) setSession((s) => skip(s));
  }, [exercise, speechOk, phase]);

  useEffect(() => {
    if (isFinished(session) && specs.length > 0 && !saving) finish(session);
    // Only reached when trailing exercises were skipped.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  const check = useCallback(() => {
    const answerText = latestValue.current;
    if (!exercise || phase !== 'answer' || !answerText.trim()) return;
    const r = evaluate(exercise, answerText);
    setResult(r);
    setPhase('feedback');
    if (r.correct) {
      hapticSuccess();
      playEffect('correct');
    } else {
      hapticError();
      playEffect('wrong');
    }
  }, [exercise, phase]);

  const quit = useCallback(() => {
    const leave = () => router.back();
    if (session.outcomes.length === 0 && phase !== 'feedback') return leave();
    if (Platform.OS === 'web') {
      if (window.confirm(t('lesson.quitBody'))) leave();
      return;
    }
    Alert.alert(t('lesson.quitTitle'), t('lesson.quitBody'), [
      { text: t('lesson.keepGoing'), style: 'cancel' },
      { text: t('lesson.quit'), style: 'destructive', onPress: leave },
    ]);
  }, [phase, session.outcomes.length, t]);

  const details: FeedbackDetails | null = useMemo(() => {
    if (!exercise || !result) return null;
    const form = exercise.form;
    const item: Sentence | Word | undefined = exercise.itemId
      ? ((bundle.sentences[exercise.itemId] as Sentence | undefined) ?? bundle.words[exercise.itemId])
      : undefined;
    const answersInTarget = exercise.kind !== 'translate' || !exercise.promptIsTarget;
    const wordIds = item && 'words' in item ? item.words : item ? [item.id] : [];
    const notes = [
      ...(form?.varies && form.note ? [form.note] : []),
      ...wordIds.map((id) => bundle.words[id]?.note).filter((n): n is string => !!n),
    ].slice(0, 3);
    const showOther = form?.otherText && (settings.showBothDialects || result.verdict === 'other_dialect');
    return {
      solution: solutionText(exercise),
      translation: item ? (answersInTarget ? ('words' in item ? item.en : item.en[0]) : form?.text) : undefined,
      audio: form && settings.listening && hasAudio(form.audio) ? form.audio : undefined,
      notes,
      otherDialect: showOther
        ? {
            label: t(result.verdict === 'other_dialect' ? `dialect.youUsed.${form!.dialect}` : `dialect.otherForm.${form!.dialect}`),
            text: result.verdict === 'other_dialect' ? (result.matched ?? form!.otherText!) : form!.otherText!,
          }
        : undefined,
    };
  }, [bundle, exercise, result, settings.listening, settings.showBothDialects, t]);

  useLessonKeys({
    enabled: phase !== 'tip',
    onEnter: () => (phase === 'feedback' && result ? advance(result.verdict) : check()),
    onNumber: (n) => {
      if (phase !== 'answer' || !exercise) return;
      if (exercise.kind === 'match') return setPressed({ n, at: Date.now() });
      if (exercise.kind === 'choice' || exercise.kind === 'listen_choose') {
        const option = exercise.options[n - 1];
        if (option) setValue(option.id);
      } else if (exercise.kind === 'fill_blank' && exercise.options?.[n - 1]) {
        setValue(exercise.options[n - 1]);
      }
    },
    audio: exercise && 'audio' in exercise ? exercise.audio : undefined,
  });

  if (specs.length === 0) {
    return (
      <View style={[styles.empty, { backgroundColor: theme.bg, paddingTop: insets.top }]}>
        <Mascot mood="sleepy" size={140} />
        <T variant="title" center>
          {t(kind === 'weak' ? 'review.noWeak' : 'review.nothingDue')}
        </T>
        <T muted center>
          {t('review.nothingDueBody')}
        </T>
        <Button label={t('common.back')} onPress={() => router.back()} testID="empty-back" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: theme.bg }]}
      behavior={Platform.OS === 'web' ? undefined : 'padding'}
    >
      <View style={[styles.header, { paddingTop: insets.top + space.sm }]}>
        <Pressable
          testID="lesson-close"
          accessibilityRole="button"
          accessibilityLabel={t('lesson.close')}
          onPress={quit}
          hitSlop={8}
          style={styles.close}
        >
          <Ionicons name="close" size={28} color={theme.muted} />
        </Pressable>
        <View style={styles.bar}>
          <ProgressBar value={phase === 'tip' ? 0 : progress(session)} label={t('lesson.progress')} />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.column}>
          {phase === 'tip' && tip ? (
            <TipCard key={tip.id} tip={tip} />
          ) : exercise && speechOk !== null ? (
            <ExerciseView
              key={`${head!.index}-${head!.attempts}`}
              exercise={exercise}
              bundle={bundle}
              value={value}
              onChange={setValue}
              onSubmit={check}
              onMatchDone={(mistakes) => advance(mistakes > 2 ? 'typo' : 'exact')}
              onSkip={() => setSession((s) => skip(s))}
              result={result ?? undefined}
              autoPlay={settings.listening}
              pressed={pressed}
            />
          ) : null}
        </View>
      </ScrollView>

      {phase === 'tip' && (
        <View style={[styles.footer, { paddingBottom: insets.bottom + space.lg }]}>
          <View style={styles.column}>
            <Button
              testID="tip-start"
              label={tipIndex < tips.length - 1 ? t('common.continue') : t('lesson.startLesson')}
              onPress={() => {
                if (bundle.patterns[tip.id] && !settings.seenPatterns.includes(tip.id)) {
                  store.updateSettings({ seenPatterns: [...store.getState().settings.seenPatterns, tip.id] });
                }
                if (tipIndex < tips.length - 1) setTipIndex(tipIndex + 1);
                else setPhase('answer');
              }}
            />
          </View>
        </View>
      )}

      {phase === 'answer' && exercise && exercise.kind !== 'match' && (
        <View style={[styles.footer, { paddingBottom: insets.bottom + space.lg }]}>
          <View style={styles.column}>
            <Button
              testID="check-button"
              label={t('lesson.check')}
              onPress={check}
              disabled={!value.trim()}
              shortcut={HAS_KEYBOARD ? 'Enter' : undefined}
            />
          </View>
        </View>
      )}

      {phase === 'feedback' && result && details && (
        <View style={styles.sheetWrap}>
          <FeedbackSheet
            result={result}
            details={details}
            bottomInset={insets.bottom}
            onContinue={() => advance(result.verdict)}
            shortcut={HAS_KEYBOARD ? 'Enter' : undefined}
          />
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingBottom: space.sm,
    width: '100%',
    maxWidth: CONTENT_WIDTH + 2 * space.lg,
    alignSelf: 'center',
  },
  bar: { flex: 1, flexDirection: 'row' },
  close: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center', marginLeft: -space.sm },
  scroll: { flexGrow: 1, padding: space.lg, paddingBottom: space.xxl },
  column: { width: '100%', maxWidth: CONTENT_WIDTH, alignSelf: 'center' },
  footer: { paddingHorizontal: space.lg, paddingTop: space.sm },
  sheetWrap: { width: '100%', maxWidth: CONTENT_WIDTH + 2 * space.lg, alignSelf: 'center' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.xl },
});

export default whenReady(SessionScreen);
