import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutRectangle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { LinearTransition, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { useMotion } from '../components/motion';
import { T } from '../components/Text';
import { hapticTap } from '../platform/haptics';
import { radius, space, useTheme } from '../theme';

interface TileProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  ghost?: boolean;
  testID?: string;
  hint: string;
}

function Tile({ label, onPress, disabled, ghost, testID, hint }: TileProps) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!disabled || !!ghost }}
      disabled={disabled || ghost}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        {
          backgroundColor: ghost ? theme.surfaceAlt : pressed ? theme.primarySoft : theme.surface,
          borderColor: theme.border,
        },
      ]}
    >
      <T variant="large" style={ghost ? { opacity: 0 } : undefined}>
        {label}
      </T>
    </Pressable>
  );
}

interface DraggableProps extends TileProps {
  motion: boolean;
  onLayoutRect: (rect: LayoutRectangle) => void;
  onDrop: (dx: number, dy: number) => void;
}

/** A tile in the answer area: tap to send it back, drag to move it to another position. */
function DraggableTile({ motion, onLayoutRect, onDrop, ...tile }: DraggableProps) {
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const lifted = useSharedValue(0);
  const pan = Gesture.Pan()
    .runOnJS(true)
    .enabled(!tile.disabled)
    .minDistance(10)
    .onUpdate((e) => {
      x.value = e.translationX;
      y.value = e.translationY;
      lifted.value = 1;
    })
    .onEnd((e) => {
      onDrop(e.translationX, e.translationY);
    })
    .onFinalize(() => {
      x.value = motion ? withSpring(0) : 0;
      y.value = motion ? withSpring(0) : 0;
      lifted.value = 0;
    });
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: lifted.value ? 1.06 : 1 }],
    zIndex: lifted.value ? 10 : 0,
  }));
  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        layout={motion ? LinearTransition.duration(150) : undefined}
        onLayout={(e) => onLayoutRect(e.nativeEvent.layout)}
        style={style}
      >
        <Tile {...tile} />
      </Animated.View>
    </GestureDetector>
  );
}

interface Props {
  tiles: string[];
  onChange: (value: string) => void;
  disabled?: boolean;
}

/** Word bank: tap tiles to build the sentence, tap again to remove, drag to reorder. */
export function TilesInput({ tiles, onChange, disabled }: Props) {
  const theme = useTheme();
  const motion = useMotion();
  const { t } = useTranslation();
  const [picked, setPicked] = useState<number[]>([]);
  const rects = useRef(new Map<number, LayoutRectangle>());

  useEffect(() => {
    onChange(picked.map((i) => tiles[i]).join(' '));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked]);

  const add = (i: number) => {
    hapticTap();
    setPicked((p) => (p.includes(i) ? p : [...p, i]));
  };
  const remove = (i: number) => {
    hapticTap();
    rects.current.delete(i);
    setPicked((p) => p.filter((x) => x !== i));
  };

  const drop = (tile: number, dx: number, dy: number) => {
    const from = rects.current.get(tile);
    if (!from) return;
    const cx = from.x + from.width / 2 + dx;
    const cy = from.y + from.height / 2 + dy;
    let target = tile;
    let bestDistance = Infinity;
    for (const i of picked) {
      const r = rects.current.get(i);
      if (!r) continue;
      const d = Math.hypot(r.x + r.width / 2 - cx, (r.y + r.height / 2 - cy) * 2);
      if (d < bestDistance) {
        bestDistance = d;
        target = i;
      }
    }
    if (target === tile) return;
    hapticTap();
    setPicked((p) => {
      const next = p.filter((x) => x !== tile);
      next.splice(p.indexOf(target), 0, tile);
      return next;
    });
  };

  return (
    <View style={styles.wrap}>
      <View
        testID="tiles-answer"
        accessibilityLabel={t('exercise.yourAnswer')}
        style={[styles.answer, { borderColor: theme.border }]}
      >
        {picked.map((i) => (
          <DraggableTile
            key={i}
            testID={`answer-tile-${tiles[i]}`}
            label={tiles[i]}
            hint={t('exercise.tileRemove')}
            disabled={disabled}
            motion={motion}
            onPress={() => remove(i)}
            onLayoutRect={(r) => rects.current.set(i, r)}
            onDrop={(dx, dy) => drop(i, dx, dy)}
          />
        ))}
      </View>
      <View style={styles.bank}>
        {tiles.map((label, i) => (
          <Tile
            key={i}
            testID={`tile-${label}`}
            label={label}
            hint={t('exercise.tileAdd')}
            ghost={picked.includes(i)}
            disabled={disabled}
            onPress={() => add(i)}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.xl },
  answer: {
    minHeight: 124,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignContent: 'flex-start',
    gap: space.sm,
    paddingVertical: space.md,
    borderTopWidth: 2,
    borderBottomWidth: 2,
  },
  bank: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm },
  tile: {
    minHeight: 48,
    minWidth: 48,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
