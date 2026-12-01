import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AudioButtons } from '@/components/AudioButtons';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { getCourse, hasAudio } from '@/content';
import type { Dialect } from '@/content/types';
import { goHome } from '@/platform/nav';
import { useAppState } from '@/state/hooks';
import { store } from '@/state/store';
import { radius, space, useTheme } from '@/theme';
import { whenReady } from '@/state/whenReady';

/** The sentence used as the audio sample for each dialect. */
const SAMPLE = 'sq.s.greet-044';

function DialectScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const current = useAppState((s) => s.settings.dialect);
  const chosenBefore = useAppState((s) => s.settings.dialectChosen);
  const [choice, setChoice] = useState<Dialect>(current);
  const sample = getCourse('sq').sentences[SAMPLE];

  const card = (dialect: Dialect) => {
    const selected = choice === dialect;
    const text = dialect === 'gheg' ? sample?.gheg?.text : sample?.text;
    const audio = dialect === 'gheg' ? `${SAMPLE}.gheg` : SAMPLE;
    return (
      <Pressable
        testID={`dialect-${dialect}`}
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        accessibilityLabel={`${t(`dialect.${dialect}Title`)}. ${t(`dialect.${dialect}Body`)}`}
        onPress={() => setChoice(dialect)}
        style={[styles.card, { backgroundColor: selected ? theme.primarySoft : theme.surface, borderColor: selected ? theme.primary : theme.border }]}
      >
        <View style={styles.cardHead}>
          <T variant="large" bold style={{ flex: 1 }}>
            {t(`dialect.${dialect}Title`)}
          </T>
          {dialect === 'gheg' && (
            <View style={[styles.beta, { backgroundColor: theme.accentSoft }]}>
              <T variant="small" bold color={theme.dark ? theme.accent : '#7A4A0E'}>
                {t('dialect.beta')}
              </T>
            </View>
          )}
          <Ionicons name={selected ? 'radio-button-on' : 'radio-button-off'} size={24} color={selected ? theme.primary : theme.muted} />
        </View>
        <T muted>{t(`dialect.${dialect}Body`)}</T>
        {text && (
          <View style={styles.sample}>
            <AudioButtons audio={hasAudio(audio) ? audio : undefined} showMissing />
            <View style={{ flex: 1 }}>
              <T bold>{text}</T>
              <T variant="small" muted>
                {sample.en}
              </T>
            </View>
          </View>
        )}
      </Pressable>
    );
  };

  const save = async () => {
    await store.updateSettings({ dialect: choice, dialectChosen: true });
    if (chosenBefore) router.back();
    else goHome();
  };

  return (
    <Screen testID="dialect-screen" style={{ gap: space.lg }} footer={<Button testID="dialect-save" label={t('dialect.choose')} onPress={save} />}>
      <T variant="title" accessibilityRole="header" style={{ marginTop: space.lg }}>
        {t('dialect.title')}
      </T>
      <T muted>{t('dialect.intro')}</T>
      <View accessibilityRole="radiogroup" style={{ gap: space.md }}>
        {card('standard')}
        {card('gheg')}
      </View>
      <T variant="small" muted>
        {t('dialect.betaNote')}
      </T>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 2, borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  beta: { borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2 },
  sample: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.sm },
});

export default whenReady(DialectScreen);
