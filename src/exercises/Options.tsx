import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { T } from '../components/Text';
import { playItem } from '../platform/audio';
import { hapticTap } from '../platform/haptics';
import { HAS_KEYBOARD } from '../platform/keyboard';
import { radius, space, useTheme } from '../theme';

export interface OptionItem {
  id: string;
  label: string;
  audio?: string;
}

interface Props {
  options: OptionItem[];
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
  /** After checking: the id of the right answer, so it can be marked. */
  reveal?: string;
  horizontal?: boolean;
}

/** Single-choice list. In the browser, options are numbered so number keys can pick them. */
export function Options({ options, value, onChange, disabled, reveal, horizontal }: Props) {
  const theme = useTheme();
  return (
    <View accessibilityRole="radiogroup" style={[styles.list, horizontal && styles.horizontal]}>
      {options.map((o, i) => {
        const selected = value === o.id;
        const right = reveal !== undefined && o.id === reveal;
        const wrong = reveal !== undefined && selected && !right;
        const border = right ? theme.correct : wrong ? theme.wrong : selected ? theme.primary : theme.border;
        const bg = right ? theme.correctSoft : wrong ? theme.wrongSoft : selected ? theme.primarySoft : theme.surface;
        return (
          <Pressable
            key={o.id}
            testID={`option-${i + 1}`}
            accessibilityRole="radio"
            accessibilityLabel={o.label}
            accessibilityState={{ selected, disabled: !!disabled }}
            disabled={disabled}
            onPress={() => {
              hapticTap();
              if (o.audio) playItem(o.audio);
              onChange(o.id);
            }}
            style={[styles.option, horizontal && styles.chip, { borderColor: border, backgroundColor: bg }]}
          >
            {HAS_KEYBOARD && (
              <View style={[styles.number, { borderColor: selected ? theme.primary : theme.border }]}>
                <T variant="small" muted={!selected} color={selected ? theme.primary : undefined} bold>
                  {i + 1}
                </T>
              </View>
            )}
            <T variant="large" style={styles.label}>
              {o.label}
            </T>
            {right && <Ionicons name="checkmark-circle" size={22} color={theme.correct} />}
            {wrong && <Ionicons name="close-circle" size={22} color={theme.wrong} />}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.md },
  horizontal: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  option: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.lg,
    borderWidth: 2,
  },
  chip: { minHeight: 52 },
  number: { width: 26, height: 26, borderRadius: 8, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  label: { flexShrink: 1, flexGrow: 1 },
});
