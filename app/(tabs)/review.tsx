import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { Mascot } from '@/components/Mascot';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { useReviewCounts } from '@/state/selectors';
import { radius, space, useTheme } from '@/theme';

export default function ReviewScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const counts = useReviewCounts();
  const nothing = counts.learned === 0;

  return (
    <Screen testID="review-screen">
      <T variant="title" accessibilityRole="header">
        {t('review.title')}
      </T>
      <View style={styles.hero}>
        <Mascot mood={counts.due > 0 ? 'thinking' : 'happy'} size={120} />
        <T center muted style={{ flex: 1 }}>
          {nothing ? t('review.empty') : counts.due > 0 ? t('review.intro') : t('review.allCaughtUp')}
        </T>
      </View>

      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <View style={styles.row}>
          <Ionicons name="repeat" size={24} color={theme.primary} />
          <View style={{ flex: 1 }}>
            <T variant="large" bold>
              {t('review.daily')}
            </T>
            <T muted testID="due-count">
              {t('review.dueCount', { count: counts.due })}
            </T>
          </View>
        </View>
        <Button
          testID="start-review"
          label={t('review.start')}
          disabled={counts.due === 0}
          onPress={() => router.push({ pathname: '/session', params: { kind: 'review' } })}
        />
      </View>

      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <View style={styles.row}>
          <Ionicons name="barbell" size={24} color={theme.accent} />
          <View style={{ flex: 1 }}>
            <T variant="large" bold>
              {t('review.weak')}
            </T>
            <T muted>{t('review.weakCount', { count: counts.weak })}</T>
          </View>
        </View>
        <Button
          testID="start-weak"
          kind="secondary"
          label={t('review.practiceWeak')}
          disabled={counts.weak === 0}
          onPress={() => router.push({ pathname: '/session', params: { kind: 'weak' } })}
        />
      </View>

      <T variant="small" muted center style={{ marginTop: space.lg }}>
        {t('review.howItWorks')}
      </T>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: space.lg, marginVertical: space.lg },
  card: { borderWidth: 1, borderRadius: radius.xl, padding: space.lg, gap: space.md, marginBottom: space.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
