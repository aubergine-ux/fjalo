import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { radius, space, useTheme } from '../theme';
import { T } from './Text';

export function Section({ title, children }: { title: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <T variant="label" muted accessibilityRole="header">
        {title}
      </T>
      <View style={[styles.group, { backgroundColor: theme.surface, borderColor: theme.border }]}>{children}</View>
    </View>
  );
}

export function ToggleRow({ label, hint, value, onChange, testID }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void; testID: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.row, { borderBottomColor: theme.border }]}>
      <View style={styles.text}>
        <T bold>{label}</T>
        {hint && (
          <T variant="small" muted>
            {hint}
          </T>
        )}
      </View>
      <Switch
        testID={testID}
        accessibilityLabel={label}
        accessibilityHint={hint}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: theme.primary, false: theme.locked }}
      />
    </View>
  );
}

export function ActionRow({ label, hint, icon, onPress, testID, value }: { label: string; hint?: string; icon?: keyof typeof Ionicons.glyphMap; onPress: () => void; testID: string; value?: string }) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
      accessibilityHint={hint}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { borderBottomColor: theme.border, backgroundColor: pressed ? theme.surfaceAlt : 'transparent' }]}
    >
      {icon && <Ionicons name={icon} size={20} color={theme.primary} />}
      <View style={styles.text}>
        <T bold>{label}</T>
        {hint && (
          <T variant="small" muted>
            {hint}
          </T>
        )}
      </View>
      {value && <T muted>{value}</T>}
      <Ionicons name="chevron-forward" size={18} color={theme.muted} />
    </Pressable>
  );
}

export function ChoiceRow<V extends string>({ label, hint, options, value, onChange, testID }: {
  label: string;
  hint?: string;
  options: { value: V; label: string }[];
  value: V;
  onChange: (v: V) => void;
  testID: string;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.row, styles.stack, { borderBottomColor: theme.border }]}>
      <View>
        <T bold>{label}</T>
        {hint && (
          <T variant="small" muted>
            {hint}
          </T>
        )}
      </View>
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={o.value}
              testID={`${testID}-${o.value}`}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={o.label}
              onPress={() => onChange(o.value)}
              style={[styles.chip, { borderColor: selected ? theme.primary : theme.border, backgroundColor: selected ? theme.primarySoft : 'transparent' }]}
            >
              <T variant="small" bold color={selected ? theme.primary : theme.muted}>
                {o.label}
              </T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.sm },
  group: { borderWidth: 1, borderRadius: radius.lg, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 60, paddingHorizontal: space.lg, paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth },
  stack: { flexDirection: 'column', alignItems: 'stretch', gap: space.sm },
  text: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { minHeight: 40, justifyContent: 'center', borderWidth: 1.5, borderRadius: radius.pill, paddingHorizontal: space.md },
});
