import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AudioButtons } from '../components/AudioButtons';
import { T } from '../components/Text';
import type { CourseBundle } from '../content/types';
import type { CheckResult } from '../engine/check';
import type { Resolved } from '../engine/resolve';
import { playItem } from '../platform/audio';
import { radius, space, useTheme } from '../theme';
import { Match } from './Match';
import { Options } from './Options';
import { Speak } from './Speak';
import { TilesInput } from './Tiles';
import { TypeInput } from './TypeInput';

interface Props {
  exercise: Resolved;
  bundle: CourseBundle;
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onMatchDone: (mistakes: number) => void;
  onSkip: () => void;
  /** Set once the answer was checked; inputs are locked and the right option is marked. */
  result?: CheckResult;
  autoPlay: boolean;
  /** Latest number key press, forwarded to exercises that handle keys themselves. */
  pressed?: { n: number; at: number };
}

export function instructionKey(exercise: Resolved): string {
  switch (exercise.kind) {
    case 'translate':
      if (exercise.input === 'tiles') return 'exercise.translateTiles';
      return exercise.promptIsTarget ? 'exercise.translateToEnglish' : `exercise.translateTo.${exercise.answer.lang}`;
    case 'choice':
      return exercise.promptIsTarget ? 'exercise.choose' : 'exercise.chooseTarget';
    case 'match':
      return 'exercise.match';
    case 'listen_type':
      return exercise.tiles.length ? 'exercise.listenTap' : 'exercise.listenType';
    case 'listen_choose':
      return 'exercise.listenChoose';
    case 'fill_blank':
      return exercise.ending ? 'exercise.chooseEnding' : 'exercise.fillBlank';
    case 'reorder':
      return 'exercise.reorder';
    case 'speak':
      return 'exercise.speak';
  }
}

function ContextChip({ exercise, bundle }: { exercise: Resolved; bundle: CourseBundle }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const context = exercise.itemId ? bundle.sentences[exercise.itemId]?.context : undefined;
  if (!context) return null;
  return (
    <View style={[styles.chip, { backgroundColor: theme.accentSoft }]}>
      <T variant="small" bold color={theme.dark ? theme.accent : '#7A4A0E'}>
        {t(`context.${context}`, { defaultValue: context })}
      </T>
    </View>
  );
}

export function ExerciseView({ exercise, bundle, value, onChange, onSubmit, onMatchDone, onSkip, result, autoPlay, pressed }: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  const locked = !!result;
  const keys = bundle.alphabetExtra;

  const promptAudio =
    exercise.kind === 'listen_type' || exercise.kind === 'listen_choose'
      ? exercise.audio
      : exercise.kind === 'translate' || exercise.kind === 'choice'
        ? exercise.audio
        : undefined;

  useEffect(() => {
    if (autoPlay && promptAudio) playItem(promptAudio);
    // Play once when the exercise appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exercise]);

  const prompt = (text: string, audio: string | undefined, isTarget: boolean) => (
    <View style={styles.prompt}>
      {isTarget && <AudioButtons audio={audio} showMissing={exercise.form?.varies && exercise.form.dialect === 'gheg'} />}
      <View style={[styles.bubble, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <T variant="large" testID="prompt-text" accessibilityLabel={text}>
          {text}
        </T>
      </View>
    </View>
  );

  let body: React.ReactNode = null;

  switch (exercise.kind) {
    case 'translate':
      body = (
        <>
          {prompt(exercise.prompt, exercise.audio, exercise.promptIsTarget)}
          {exercise.input === 'tiles' ? (
            <TilesInput tiles={exercise.tiles} onChange={onChange} disabled={locked} />
          ) : (
            <TypeInput
              value={value}
              onChange={onChange}
              onSubmit={onSubmit}
              disabled={locked}
              keys={exercise.promptIsTarget ? [] : keys}
              lang={exercise.answer.lang}
              placeholder={exercise.promptIsTarget ? t('exercise.typeEnglish') : t(`exercise.typeIn.${exercise.answer.lang}`)}
            />
          )}
        </>
      );
      break;
    case 'choice':
      body = (
        <>
          {prompt(exercise.prompt, exercise.audio, exercise.promptIsTarget)}
          <Options options={exercise.options} value={value} onChange={onChange} disabled={locked} reveal={locked ? exercise.correct : undefined} />
        </>
      );
      break;
    case 'match':
      body = <Match pairs={exercise.pairs} onDone={onMatchDone} pressed={pressed} />;
      break;
    case 'listen_type':
      body = (
        <>
          <View style={styles.center}>
            <AudioButtons audio={exercise.audio} size="large" />
          </View>
          {exercise.tiles.length ? (
            <TilesInput tiles={exercise.tiles} onChange={onChange} disabled={locked} />
          ) : (
            <TypeInput
              value={value}
              onChange={onChange}
              onSubmit={onSubmit}
              disabled={locked}
              keys={keys}
              lang={exercise.answer.lang}
              placeholder={t(`exercise.typeIn.${exercise.answer.lang}`)}
            />
          )}
        </>
      );
      break;
    case 'listen_choose':
      body = (
        <>
          <View style={styles.center}>
            <AudioButtons audio={exercise.audio} size="large" />
          </View>
          <Options options={exercise.options} value={value} onChange={onChange} disabled={locked} reveal={locked ? exercise.correct : undefined} />
        </>
      );
      break;
    case 'fill_blank': {
      const chosen = exercise.options ? value : '';
      body = (
        <>
          <View style={[styles.bubble, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <T variant="large" accessibilityLabel={`${exercise.before} ${t('exercise.blank')} ${exercise.after}`}>
              {exercise.before}
              <T
                variant="large"
                bold
                color={chosen ? theme.primary : theme.muted}
                style={{ textDecorationLine: 'underline' }}
              >
                {chosen || ' ______ '}
              </T>
              {exercise.after}
            </T>
            <T muted style={{ marginTop: space.sm }}>
              {exercise.en}
            </T>
          </View>
          {exercise.options ? (
            <Options
              horizontal
              options={exercise.options.map((o) => ({ id: o, label: o }))}
              value={value}
              onChange={onChange}
              disabled={locked}
              reveal={locked ? exercise.answer.primary : undefined}
            />
          ) : (
            <TypeInput compact value={value} onChange={onChange} onSubmit={onSubmit} disabled={locked} keys={keys} lang={exercise.answer.lang} />
          )}
        </>
      );
      break;
    }
    case 'reorder':
      body = (
        <>
          {prompt(exercise.en, undefined, false)}
          <TilesInput tiles={exercise.tiles} onChange={onChange} disabled={locked} />
        </>
      );
      break;
    case 'speak':
      body = (
        <>
          <View style={styles.prompt}>
            <AudioButtons audio={exercise.audio} />
            <View style={[styles.bubble, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <T variant="large">{exercise.text}</T>
              <T muted>{exercise.en}</T>
            </View>
          </View>
          <Speak course={bundle.id} value={value} onChange={onChange} onHeard={onSubmit} onSkip={onSkip} disabled={locked} />
        </>
      );
      break;
  }

  return (
    <View style={styles.wrap} testID={`ex:${exercise.kind}:${exercise.itemId ?? 'match'}`}>
      <View style={styles.heading}>
        <T variant="title" accessibilityRole="header" testID="instruction">
          {t(instructionKey(exercise))}
        </T>
        <ContextChip exercise={exercise} bundle={bundle} />
        {exercise.audioMissing && (
          <T variant="small" muted>
            {t('audio.comingSoonSwap')}
          </T>
        )}
      </View>
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.xl },
  heading: { gap: space.sm, alignItems: 'flex-start' },
  prompt: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  bubble: { flex: 1, borderWidth: 1.5, borderRadius: radius.lg, padding: space.lg, gap: space.xs },
  center: { alignItems: 'center', paddingVertical: space.md },
  chip: { borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 3 },
});
