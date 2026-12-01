import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { radius, space, TOUCH, useTheme } from '../theme';
import { useMotion } from './motion';
import { T } from './Text';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface ButtonProps {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'ghost' | 'correct' | 'wrong';
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  busy?: boolean;
  hint?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  /** Small key name shown on wide screens, e.g. "Enter". */
  shortcut?: string;
}

export function Button({ label, onPress, kind = 'primary', icon, disabled, busy, hint, testID, style, shortcut }: ButtonProps) {
  const theme = useTheme();
  const motion = useMotion();
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const colors = {
    primary: { bg: theme.primary, fg: theme.onPrimary, border: theme.primary },
    correct: { bg: theme.correct, fg: theme.dark ? '#0B1F1C' : '#FFFFFF', border: theme.correct },
    wrong: { bg: theme.wrong, fg: theme.dark ? '#2A0F0B' : '#FFFFFF', border: theme.wrong },
    secondary: { bg: theme.surface, fg: theme.text, border: theme.border },
    ghost: { bg: 'transparent', fg: theme.primary, border: 'transparent' },
  }[kind];

  return (
    <AnimatedPressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      disabled={disabled || busy}
      onPress={onPress}
      onPressIn={() => motion && (scale.value = withTiming(0.97, { duration: 80 }))}
      onPressOut={() => motion && (scale.value = withTiming(1, { duration: 120 }))}
      style={[
        styles.base,
        { backgroundColor: disabled ? theme.surfaceAlt : colors.bg, borderColor: disabled ? theme.border : colors.border },
        animated,
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={colors.fg} />
      ) : (
        <View style={styles.row}>
          {icon && <Ionicons name={icon} size={20} color={disabled ? theme.muted : colors.fg} />}
          <T bold color={disabled ? theme.muted : colors.fg} numberOfLines={2} center>
            {label}
          </T>
          {shortcut && (
            <View style={[styles.key, { borderColor: disabled ? theme.muted : colors.fg }]}>
              <T variant="small" color={disabled ? theme.muted : colors.fg}>
                {shortcut}
              </T>
            </View>
          )}
        </View>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: TOUCH + 4,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  key: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 6, opacity: 0.7, marginLeft: space.xs },
});
