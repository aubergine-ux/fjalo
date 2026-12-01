import { Ionicons } from '@expo/vector-icons';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { T } from '../components/Text';
import { listen, type Listening } from '../platform/speech';
import { radius, space, useTheme } from '../theme';

interface Props {
  course: string;
  value: string;
  onChange: (text: string) => void;
  onHeard: () => void;
  onSkip: () => void;
  disabled?: boolean;
}

export function Speak({ course, value, onChange, onHeard, onSkip, disabled }: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [active, setActive] = useState(false);
  const [denied, setDenied] = useState(false);
  const session = useRef<Listening | null>(null);

  const toggle = async () => {
    if (active) {
      session.current?.stop();
      return;
    }
    const started = await listen(course, onChange);
    if (!started) {
      setDenied(true);
      return;
    }
    session.current = started;
    setActive(true);
    const text = await started.result;
    setActive(false);
    session.current = null;
    if (text) {
      onChange(text);
      onHeard();
    }
  };

  return (
    <View style={styles.wrap}>
      <Pressable
        testID="speak-button"
        accessibilityRole="button"
        accessibilityLabel={active ? t('exercise.stopListening') : t('exercise.tapToSpeak')}
        disabled={disabled}
        onPress={toggle}
        style={[styles.mic, { backgroundColor: active ? theme.accent : theme.primary }]}
      >
        <Ionicons name={active ? 'stop' : 'mic'} size={40} color={theme.onPrimary} />
      </Pressable>
      <T muted center>
        {denied ? t('exercise.micDenied') : active ? t('exercise.listening') : t('exercise.tapToSpeak')}
      </T>
      {!!value && (
        <View style={[styles.heard, { backgroundColor: theme.surfaceAlt }]}>
          <T variant="large" center>
            {value}
          </T>
        </View>
      )}
      <Pressable testID="speak-skip" accessibilityRole="button" onPress={onSkip} disabled={disabled} style={styles.skip}>
        <T color={theme.primary} bold>
          {t('exercise.cantSpeak')}
        </T>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: space.lg },
  mic: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center' },
  heard: { alignSelf: 'stretch', borderRadius: radius.lg, padding: space.lg },
  skip: { minHeight: 48, justifyContent: 'center', paddingHorizontal: space.lg },
});
