import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { hapticTap } from '../platform/haptics';
import { radius, space, useTheme } from '../theme';
import { T } from './Text';

/** A row of the language's special letters, shown above the keyboard while typing. */
export function KeyRow({ keys, onKey }: { keys: string[]; onKey: (char: string) => void }) {
  const theme = useTheme();
  const { t } = useTranslation();
  if (!keys.length) return null;
  return (
    <ScrollView
      horizontal
      keyboardShouldPersistTaps="always"
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      accessibilityRole="toolbar"
      accessibilityLabel={t('lesson.specialKeys')}
    >
      {keys.map((k) => (
        <Pressable
          key={k}
          testID={`key-${k}`}
          accessibilityRole="button"
          accessibilityLabel={t('lesson.insertLetter', { letter: k })}
          onPress={() => {
            hapticTap();
            onKey(k);
          }}
          style={({ pressed }) => [
            styles.key,
            { backgroundColor: pressed ? theme.primarySoft : theme.surface, borderColor: theme.border },
          ]}
        >
          <T variant="large" bold>
            {k}
          </T>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: space.sm, paddingVertical: space.sm, paddingHorizontal: 2 },
  key: {
    minWidth: 44,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.sm,
  },
});
