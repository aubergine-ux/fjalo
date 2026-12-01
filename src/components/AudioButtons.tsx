import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { playItem } from '../platform/audio';
import { radius, space, TOUCH, useTheme } from '../theme';
import { T } from './Text';

interface Props {
  audio?: string;
  /** Large round buttons for listening exercises, compact ones next to a sentence. */
  size?: 'large' | 'small';
  /** Shown instead of the buttons when an item has no recording yet. */
  showMissing?: boolean;
}

export function AudioButtons({ audio, size = 'small', showMissing }: Props) {
  const theme = useTheme();
  const { t } = useTranslation();

  if (!audio) {
    if (!showMissing) return null;
    return (
      <View style={[styles.missing, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
        <Ionicons name="mic-outline" size={16} color={theme.muted} />
        <T variant="small" muted>
          {t('audio.comingSoon')}
        </T>
      </View>
    );
  }

  const big = size === 'large';
  const dim = big ? 88 : TOUCH;
  return (
    <View style={styles.row}>
      <Pressable
        testID="audio-play"
        accessibilityRole="button"
        accessibilityLabel={t('audio.play')}
        onPress={() => playItem(audio)}
        style={[styles.button, { width: dim, height: dim, backgroundColor: theme.primary, borderRadius: big ? radius.xl : radius.md }]}
      >
        <Ionicons name="volume-high" size={big ? 40 : 22} color={theme.onPrimary} />
      </Pressable>
      <Pressable
        testID="audio-slow"
        accessibilityRole="button"
        accessibilityLabel={t('audio.playSlow')}
        onPress={() => playItem(audio, { slow: true })}
        style={[
          styles.button,
          {
            width: big ? 60 : TOUCH,
            height: big ? 60 : TOUCH,
            backgroundColor: theme.primarySoft,
            borderRadius: radius.md,
          },
        ]}
      >
        <Ionicons name="hourglass-outline" size={big ? 26 : 20} color={theme.primary} />
        {big && (
          <T variant="small" color={theme.primary} style={{ fontSize: 10, lineHeight: 12 }}>
            {t('audio.slow')}
          </T>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  button: { alignItems: 'center', justifyContent: 'center' },
  missing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
  },
});
