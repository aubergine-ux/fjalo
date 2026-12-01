import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { radius, useTheme } from '../theme';
import { useMotion } from './motion';

export function ProgressBar({ value, color, height = 12, label }: { value: number; color?: string; height?: number; label?: string }) {
  const theme = useTheme();
  const motion = useMotion();
  const clamped = Math.max(0, Math.min(1, value));
  const width = useSharedValue(clamped);
  useEffect(() => {
    width.value = motion ? withTiming(clamped, { duration: 350 }) : clamped;
  }, [clamped, motion, width]);
  const fill = useAnimatedStyle(() => ({ width: `${width.value * 100}%` }));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={[styles.track, { height, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
    >
      <Animated.View style={[styles.fill, { backgroundColor: color ?? theme.primary }, fill]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flex: 1, borderRadius: radius.pill, overflow: 'hidden', borderWidth: 1 },
  fill: { height: '100%', borderRadius: radius.pill },
});
