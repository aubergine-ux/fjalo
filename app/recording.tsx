import { Ionicons } from '@expo/vector-icons';
import { createAudioPlayer, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from 'expo-audio';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { audioName } from '@/content/audioName';
import { isHumanAudio } from '@/content';
import { exportRecordings, recordedNames, recordingFile, RECORDING_SUPPORTED, saveRecording } from '@/platform/recordings';
import { useCourse } from '@/state/selectors';
import { radius, space, TOUCH, useTheme } from '@/theme';
import { whenReady } from '@/state/whenReady';

type Filter = 'todo' | 'all' | 'gheg';

interface Entry {
  key: string;
  text: string;
  en: string;
  gheg: boolean;
  note?: string;
}

/**
 * Hidden screen for native speakers: read each sentence, and the take is saved under
 * the file name the content build expects. Opened by tapping the version number seven times.
 */
function RecordingScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const bundle = useCourse();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [filter, setFilter] = useState<Filter>('todo');
  const [index, setIndex] = useState(0);
  const [recording, setRecording] = useState(false);
  const [done, setDone] = useState<Set<string>>(() => (bundle ? recordedNames(bundle.id) : new Set()));

  const entries = useMemo(() => {
    if (!bundle) return [];
    const out: Entry[] = [];
    for (const item of [...Object.values(bundle.sentences), ...Object.values(bundle.words)]) {
      const en = Array.isArray(item.en) ? item.en[0] : item.en;
      out.push({ key: item.id, text: item.text, en, gheg: false });
      if (item.gheg) out.push({ key: `${item.id}.gheg`, text: item.gheg.text, en, gheg: true, note: item.gheg.note });
    }
    return out;
  }, [bundle]);

  const visible = useMemo(
    () =>
      entries.filter((e) =>
        filter === 'gheg' ? e.gheg : filter === 'todo' ? !done.has(audioName(e.key)) && !isHumanAudio(e.key) : true,
      ),
    // The to-do list is fixed while recording so finished items do not jump away mid-session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [entries, filter],
  );

  if (!bundle) return null;
  const entry = visible[Math.min(index, Math.max(visible.length - 1, 0))];
  const recorded = entry ? done.has(audioName(entry.key)) : false;

  const toggle = async () => {
    if (!entry) return;
    if (recording) {
      await recorder.stop();
      setRecording(false);
      if (recorder.uri) {
        saveRecording(bundle.id, entry.key, recorder.uri);
        setDone((d) => new Set(d).add(audioName(entry.key)));
      }
      return;
    }
    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t('exercise.micDenied'));
      return;
    }
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
    setRecording(true);
  };

  const play = async () => {
    if (!entry) return;
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    const player = createAudioPlayer(recordingFile(bundle.id, entry.key).uri);
    player.play();
  };

  const doExport = async () => {
    const count = await exportRecordings(bundle.id);
    if (count !== null) Alert.alert(t('recording.exported', { count }));
  };

  return (
    <Screen testID="recording-screen" style={{ gap: space.lg }}>
      <View style={styles.head}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.back')} onPress={() => router.back()} style={styles.back}>
          <Ionicons name="chevron-back" size={26} color={theme.text} />
        </Pressable>
        <T variant="title" accessibilityRole="header">
          {t('recording.title')}
        </T>
      </View>
      <T muted>{t('recording.intro')}</T>

      {!RECORDING_SUPPORTED ? (
        <T>{t('recording.mobileOnly')}</T>
      ) : (
        <>
          <View style={styles.filters} accessibilityRole="radiogroup">
            {(['todo', 'all', 'gheg'] as Filter[])
              .filter((f) => f !== 'gheg' || bundle.id === 'sq')
              .map((f) => (
                <Pressable
                  key={f}
                  testID={`recording-filter-${f}`}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: filter === f }}
                  onPress={() => {
                    setFilter(f);
                    setIndex(0);
                  }}
                  style={[styles.filter, { borderColor: filter === f ? theme.primary : theme.border, backgroundColor: filter === f ? theme.primarySoft : 'transparent' }]}
                >
                  <T variant="small" bold color={filter === f ? theme.primary : theme.muted}>
                    {t(`recording.filter.${f}`)}
                  </T>
                </Pressable>
              ))}
          </View>

          {entry ? (
            <View style={[styles.card, { backgroundColor: theme.surface, borderColor: recorded ? theme.correct : theme.border }]}>
              <T variant="small" muted>
                {index + 1} / {visible.length} · {audioName(entry.key)}
                {entry.gheg ? ` · ${t('dialect.short.gheg')}` : ''}
              </T>
              <T variant="hero">{entry.text}</T>
              <T muted>{entry.en}</T>
              {entry.note && <T variant="small">{entry.note}</T>}
              {recorded && (
                <View style={styles.row}>
                  <Ionicons name="checkmark-circle" size={18} color={theme.correct} />
                  <T color={theme.correct} bold>
                    {t('recording.saved')}
                  </T>
                </View>
              )}
            </View>
          ) : (
            <T center>{t('recording.nothing')}</T>
          )}

          {entry && (
            <View style={styles.controls}>
              <Pressable
                testID="recording-toggle"
                accessibilityRole="button"
                accessibilityLabel={recording ? t('recording.stop') : t('recording.record')}
                onPress={toggle}
                style={[styles.mic, { backgroundColor: recording ? theme.wrong : theme.primary }]}
              >
                <Ionicons name={recording ? 'stop' : 'mic'} size={38} color={theme.onPrimary} />
              </Pressable>
              <T muted>{recording ? t('recording.recordingNow') : recorded ? t('recording.again') : t('recording.record')}</T>
            </View>
          )}

          <View style={styles.nav}>
            <Button kind="secondary" icon="chevron-back" label={t('recording.previous')} disabled={index === 0 || recording} onPress={() => setIndex((i) => i - 1)} style={styles.flex} />
            <Button kind="secondary" icon="play" label={t('recording.listen')} disabled={!recorded || recording} onPress={play} style={styles.flex} />
            <Button testID="recording-next" label={t('recording.next')} disabled={index >= visible.length - 1 || recording} onPress={() => setIndex((i) => i + 1)} style={styles.flex} />
          </View>

          <Button testID="recording-export" kind="secondary" icon="folder-open-outline" label={t('recording.export', { count: done.size })} disabled={done.size === 0 || recording} onPress={doExport} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  back: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center', marginLeft: -space.md },
  filters: { flexDirection: 'row', gap: space.sm },
  filter: { minHeight: 40, justifyContent: 'center', borderWidth: 1.5, borderRadius: radius.pill, paddingHorizontal: space.md },
  card: { borderWidth: 2, borderRadius: radius.xl, padding: space.xl, gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  controls: { alignItems: 'center', gap: space.sm },
  mic: { width: 92, height: 92, borderRadius: 46, alignItems: 'center', justifyContent: 'center' },
  nav: { flexDirection: 'row', gap: space.sm },
  flex: { flex: 1, paddingHorizontal: space.sm },
});

export default whenReady(RecordingScreen);
