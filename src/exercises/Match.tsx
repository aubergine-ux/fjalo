import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { useMotion } from '../components/motion';
import { T } from '../components/Text';
import { shuffle } from '../engine/text';
import { playEffect, playItem } from '../platform/audio';
import { hapticError, hapticSuccess, hapticTap } from '../platform/haptics';
import { HAS_KEYBOARD } from '../platform/keyboard';
import { radius, space, useTheme } from '../theme';

export interface Pair {
  id: string;
  target: string;
  en: string;
  audio?: string;
}

interface CardProps {
  label: string;
  state: 'idle' | 'selected' | 'done' | 'wrong';
  onPress: () => void;
  testID: string;
  number: number;
}

function Card({ label, state, onPress, testID, number }: CardProps) {
  const theme = useTheme();
  const motion = useMotion();
  const shake = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));
  if (state === 'wrong' && motion && shake.value === 0) {
    shake.value = withSequence(
      withTiming(-6, { duration: 50 }),
      withTiming(6, { duration: 50 }),
      withTiming(-4, { duration: 50 }),
      withTiming(0, { duration: 50 }),
    );
  }
  const border = { idle: theme.border, selected: theme.primary, done: theme.correct, wrong: theme.wrong }[state];
  const bg = { idle: theme.surface, selected: theme.primarySoft, done: theme.correctSoft, wrong: theme.wrongSoft }[state];
  return (
    <Animated.View style={style}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: state === 'selected', disabled: state === 'done' }}
        disabled={state === 'done'}
        onPress={onPress}
        style={[styles.card, { borderColor: border, backgroundColor: bg, opacity: state === 'done' ? 0.55 : 1 }]}
      >
        {HAS_KEYBOARD && (
          <T variant="small" muted style={styles.number}>
            {number}
          </T>
        )}
        <T variant="large" center style={styles.label}>
          {label}
        </T>
      </Pressable>
    </Animated.View>
  );
}

interface Props {
  pairs: Pair[];
  /** Called once every pair is matched, with the number of wrong attempts. */
  onDone: (mistakes: number) => void;
  /** A number key pressed on a physical keyboard: 1-5 pick the left column, 6-9 and 0 the right. */
  pressed?: { n: number; at: number };
}

export function Match({ pairs, onDone, pressed }: Props) {
  const { t } = useTranslation();
  const left = useMemo(() => shuffle(pairs), [pairs]);
  const right = useMemo(() => shuffle(pairs), [pairs]);
  const [pick, setPick] = useState<{ side: 'l' | 'r'; id: string } | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const [wrong, setWrong] = useState<string[]>([]);
  const [mistakes, setMistakes] = useState(0);

  const tap = (side: 'l' | 'r', pair: Pair) => {
    if (wrong.length) return;
    hapticTap();
    if (side === 'l' && pair.audio) playItem(pair.audio);
    if (!pick || pick.side === side) {
      setPick({ side, id: pair.id });
      return;
    }
    if (pick.id === pair.id) {
      hapticSuccess();
      const next = [...done, pair.id];
      setDone(next);
      setPick(null);
      if (next.length === pairs.length) {
        playEffect('correct');
        setTimeout(() => onDone(mistakes), 350);
      }
      return;
    }
    hapticError();
    setMistakes((m) => m + 1);
    setWrong([`${pick.side}:${pick.id}`, `${side}:${pair.id}`]);
    setPick(null);
    setTimeout(() => setWrong([]), 450);
  };

  useEffect(() => {
    if (!pressed) return;
    const index = pressed.n - 1;
    const pair = index < left.length ? left[index] : right[index - left.length];
    if (pair && !done.includes(pair.id)) tap(index < left.length ? 'l' : 'r', pair);
    // Runs once per key press.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pressed]);

  const stateOf = (side: 'l' | 'r', id: string): CardProps['state'] =>
    done.includes(id)
      ? 'done'
      : wrong.includes(`${side}:${id}`)
        ? 'wrong'
        : pick?.side === side && pick.id === id
          ? 'selected'
          : 'idle';

  return (
    <View style={styles.columns} accessibilityLabel={t('exercise.match')}>
      <View style={styles.column}>
        {left.map((p, i) => (
          <Card key={p.id} number={i + 1} testID={`match-l-${p.id}`} label={p.target} state={stateOf('l', p.id)} onPress={() => tap('l', p)} />
        ))}
      </View>
      <View style={styles.column}>
        {right.map((p, i) => (
          <Card
            key={p.id}
            number={left.length + i + 1 === 10 ? 0 : left.length + i + 1}
            testID={`match-r-${p.id}`}
            label={p.en}
            state={stateOf('r', p.id)}
            onPress={() => tap('r', p)}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  columns: { flexDirection: 'row', gap: space.md },
  column: { flex: 1, gap: space.md },
  card: {
    minHeight: 60,
    borderRadius: radius.lg,
    borderWidth: 2,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    justifyContent: 'center',
  },
  number: { position: 'absolute', top: 4, left: 8 },
  label: { paddingHorizontal: space.sm },
});
