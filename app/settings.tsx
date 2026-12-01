import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/components/Screen';
import { ActionRow, ChoiceRow, Section, ToggleRow } from '@/components/SettingRows';
import { T } from '@/components/Text';
import { exportBackup, importBackup } from '@/platform/backup';
import { requestReminderPermission, syncReminder } from '@/platform/notifications';
import { useAppState } from '@/state/hooks';
import { store, type Settings } from '@/state/store';
import { radius, space, TOUCH, useTheme } from '@/theme';
import { whenReady } from '@/state/whenReady';

function notify(title: string, body?: string) {
  if (Platform.OS === 'web') window.alert(body ? `${title}\n\n${body}` : title);
  else Alert.alert(title, body);
}

function Stepper({ value, onChange, label, testID }: { value: string; onChange: (delta: number) => void; label: string; testID: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const button = (delta: number, icon: 'remove' | 'add') => (
    <Pressable
      testID={`${testID}-${icon}`}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${t(delta > 0 ? 'common.later' : 'common.earlier')}`}
      onPress={() => onChange(delta)}
      style={[styles.step, { borderColor: theme.border }]}
    >
      <Ionicons name={icon} size={20} color={theme.primary} />
    </Pressable>
  );
  return (
    <View style={styles.stepper}>
      {button(-1, 'remove')}
      <T variant="large" bold style={styles.stepValue} accessibilityLabel={`${label}: ${value}`} testID={`${testID}-value`}>
        {value}
      </T>
      {button(1, 'add')}
    </View>
  );
}

function SettingsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const settings = useAppState((s) => s.settings);
  const [busy, setBusy] = useState(false);
  const taps = useRef(0);

  const set = (patch: Partial<Settings>) => store.updateSettings(patch);

  const setReminder = async (patch: Partial<Settings>) => {
    if (patch.reminderEnabled && !(await requestReminderPermission())) {
      notify(t('settings.reminderDenied'));
      return;
    }
    await set(patch);
    await syncReminder();
  };

  const shiftTime = (minutes: number) => {
    const total = (settings.reminderHour * 60 + settings.reminderMinute + minutes + 1440) % 1440;
    setReminder({ reminderHour: Math.floor(total / 60), reminderMinute: total % 60 });
  };

  const doExport = async () => {
    setBusy(true);
    try {
      await exportBackup();
    } catch {
      notify(t('settings.exportFailed'));
    } finally {
      setBusy(false);
    }
  };

  const runImport = async () => {
    setBusy(true);
    try {
      if (await importBackup()) {
        await syncReminder();
        notify(t('settings.importDone'));
      }
    } catch (e) {
      notify(t('settings.importFailed'), t(`settings.importError.${(e as Error).message}`, { defaultValue: t('settings.importError.not_backup') }));
    } finally {
      setBusy(false);
    }
  };

  const doImport = () => {
    if (Platform.OS === 'web') {
      if (window.confirm(t('settings.importWarning'))) runImport();
      return;
    }
    Alert.alert(t('settings.importTitle'), t('settings.importWarning'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('settings.importConfirm'), style: 'destructive', onPress: runImport },
    ]);
  };

  const time = `${String(settings.reminderHour).padStart(2, '0')}:${String(settings.reminderMinute).padStart(2, '0')}`;
  const version = Constants.expoConfig?.version ?? '';

  return (
    <Screen testID="settings-screen" style={{ gap: space.xl }}>
      <View style={styles.head}>
        <Pressable testID="settings-back" accessibilityRole="button" accessibilityLabel={t('common.back')} onPress={() => router.back()} style={styles.back}>
          <Ionicons name="chevron-back" size={26} color={theme.text} />
        </Pressable>
        <T variant="title" accessibilityRole="header">
          {t('settings.title')}
        </T>
      </View>

      {settings.course === 'sq' && (
        <Section title={t('settings.dialect')}>
          <ActionRow
            testID="settings-dialect"
            label={t('settings.dialectChoice')}
            value={t(`dialect.short.${settings.dialect}`)}
            onPress={() => router.push('/dialect')}
          />
          <ToggleRow
            testID="settings-show-both"
            label={t('settings.showBoth')}
            hint={t('settings.showBothHint')}
            value={settings.showBothDialects}
            onChange={(v) => set({ showBothDialects: v })}
          />
        </Section>
      )}

      <Section title={t('settings.exercises')}>
        <ToggleRow testID="settings-listening" label={t('settings.listening')} hint={t('settings.listeningHint')} value={settings.listening} onChange={(v) => set({ listening: v })} />
        <ToggleRow testID="settings-speaking" label={t('settings.speaking')} hint={t('settings.speakingHint')} value={settings.speaking} onChange={(v) => set({ speaking: v })} />
      </Section>

      <Section title={t('settings.feedback')}>
        <ToggleRow testID="settings-sounds" label={t('settings.sounds')} value={settings.sounds} onChange={(v) => set({ sounds: v })} />
        {Platform.OS !== 'web' && (
          <ToggleRow testID="settings-haptics" label={t('settings.haptics')} value={settings.haptics} onChange={(v) => set({ haptics: v })} />
        )}
        <ToggleRow testID="settings-animations" label={t('settings.animations')} hint={t('settings.animationsHint')} value={settings.animations} onChange={(v) => set({ animations: v })} />
      </Section>

      <Section title={t('settings.reminders')}>
        <ToggleRow
          testID="settings-reminder"
          label={t('settings.dailyReminder')}
          hint={t(Platform.OS === 'web' ? 'settings.reminderHintWeb' : 'settings.reminderHint')}
          value={settings.reminderEnabled}
          onChange={(v) => setReminder({ reminderEnabled: v })}
        />
        {settings.reminderEnabled && (
          <View style={styles.timeRow}>
            <T bold style={{ flex: 1 }}>
              {t('settings.reminderTime')}
            </T>
            <Stepper testID="reminder-time" label={t('settings.reminderTime')} value={time} onChange={(d) => shiftTime(d * 15)} />
          </View>
        )}
      </Section>

      {Platform.OS === 'web' && (
        <Section title={t('settings.typing')}>
          <ChoiceRow
            testID="settings-diacritics"
            label={t('settings.diacritics')}
            hint={t(`settings.diacriticsHint.${settings.diacriticInput}`)}
            value={settings.diacriticInput}
            onChange={(v) => set({ diacriticInput: v })}
            options={[
              { value: 'suffix', label: t('settings.diacriticsMode.suffix') },
              { value: 'deadkey', label: t('settings.diacriticsMode.deadkey') },
              { value: 'off', label: t('settings.diacriticsMode.off') },
            ]}
          />
        </Section>
      )}

      <Section title={t('settings.appearance')}>
        <ChoiceRow
          testID="settings-theme"
          label={t('settings.theme')}
          value={settings.theme}
          onChange={(v) => set({ theme: v })}
          options={[
            { value: 'system', label: t('settings.themeSystem') },
            { value: 'light', label: t('settings.themeLight') },
            { value: 'dark', label: t('settings.themeDark') },
          ]}
        />
        <ChoiceRow
          testID="settings-locale"
          label={t('settings.language')}
          value={settings.locale}
          onChange={(v) => set({ locale: v })}
          options={[
            { value: 'system', label: t('settings.themeSystem') },
            { value: 'en', label: 'English' },
            { value: 'sq', label: 'Shqip' },
            { value: 'sk', label: 'Slovenčina' },
          ]}
        />
      </Section>

      <Section title={t('settings.data')}>
        <ActionRow testID="settings-export" icon="share-outline" label={t('settings.export')} hint={t('settings.exportHint')} onPress={() => !busy && doExport()} />
        <ActionRow testID="settings-import" icon="download-outline" label={t('settings.import')} hint={t('settings.importHint')} onPress={() => !busy && doImport()} />
        <ActionRow testID="settings-transfer" icon="qr-code-outline" label={t('settings.transfer')} hint={t('settings.transferHint')} onPress={() => router.push('/transfer')} />
      </Section>

      <Section title={t('settings.about')}>
        <View style={styles.about}>
          <T>{t('settings.privacy')}</T>
          <T variant="small" muted>
            {t('settings.contentStatus')}
          </T>
        </View>
        <Pressable
          testID="settings-version"
          accessibilityLabel={t('settings.version', { version })}
          onPress={() => {
            taps.current += 1;
            if (taps.current >= 7) {
              taps.current = 0;
              router.push('/recording');
            }
          }}
          style={styles.about}
        >
          <T variant="small" muted>
            {t('settings.version', { version })}
          </T>
        </Pressable>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  back: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center', marginLeft: -space.md },
  timeRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  step: { width: TOUCH, height: TOUCH, borderWidth: 1.5, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  stepValue: { minWidth: 64, textAlign: 'center' },
  about: { paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.xs },
});

export default whenReady(SettingsScreen);
