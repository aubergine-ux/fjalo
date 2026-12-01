import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { ProgressBar } from '@/components/ProgressBar';
import { QrCode } from '@/components/QrCode';
import { Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { encodeTransfer, TransferReceiver } from '@/engine/transfer';
import { hapticSuccess } from '@/platform/haptics';
import { syncReminder } from '@/platform/notifications';
import { Scanner } from '@/platform/Scanner';
import { store } from '@/state/store';
import type { Snapshot } from '@/storage/types';
import { space, TOUCH, useTheme } from '@/theme';
import { whenReady } from '@/state/whenReady';

type Mode = 'menu' | 'send' | 'receive';

function Send() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const [parts, setParts] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    store.exportSnapshot().then((snapshot) => setParts(encodeTransfer(snapshot)));
  }, []);

  useEffect(() => {
    if (parts.length < 2 || paused) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % parts.length), 900);
    return () => clearInterval(timer);
  }, [parts.length, paused]);

  if (!parts.length) return null;
  const size = Math.min(width - space.lg * 2, 360);
  return (
    <View style={styles.center}>
      <T center muted>
        {parts.length > 1 ? t('transfer.sendMany', { count: parts.length }) : t('transfer.sendOne')}
      </T>
      <QrCode value={parts[index]} size={size} label={t('transfer.codeLabel', { n: index + 1, total: parts.length })} />
      {parts.length > 1 && (
        <>
          <T bold testID="qr-part">
            {t('transfer.codeLabel', { n: index + 1, total: parts.length })}
          </T>
          <Button
            kind="secondary"
            icon={paused ? 'play' : 'pause'}
            label={paused ? t('transfer.resume') : t('transfer.pause')}
            onPress={() => setPaused((p) => !p)}
          />
        </>
      )}
    </View>
  );
}

function Receive({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const receiver = useRef(new TransferReceiver());
  const [progress, setProgress] = useState({ received: 0, total: 0 });
  const [failed, setFailed] = useState(false);
  const finished = useRef(false);

  const apply = useCallback(
    async (snapshot: Snapshot) => {
      await store.importSnapshot(snapshot);
      await syncReminder();
      hapticSuccess();
      onDone();
    },
    [onDone],
  );

  const confirm = useCallback(
    (snapshot: Snapshot) => {
      const reset = () => {
        finished.current = false;
        receiver.current = new TransferReceiver();
        setProgress({ received: 0, total: 0 });
      };
      if (Platform.OS === 'web') {
        if (window.confirm(t('settings.importWarning'))) apply(snapshot);
        else reset();
        return;
      }
      Alert.alert(t('settings.importTitle'), t('settings.importWarning'), [
        { text: t('common.cancel'), style: 'cancel', onPress: reset },
        { text: t('settings.importConfirm'), style: 'destructive', onPress: () => apply(snapshot) },
      ]);
    },
    [apply, t],
  );

  const onScan = useCallback(
    (text: string) => {
      if (finished.current) return;
      try {
        const result = receiver.current.add(text);
        if (!result) return;
        setFailed(false);
        setProgress({ received: result.received, total: result.total });
        if (result.snapshot) {
          finished.current = true;
          confirm(result.snapshot);
        }
      } catch {
        receiver.current = new TransferReceiver();
        setProgress({ received: 0, total: 0 });
        setFailed(true);
      }
    },
    [confirm],
  );

  const size = Math.min(width - space.lg * 2, 360);
  return (
    <View style={styles.center}>
      <T center muted>
        {t('transfer.receiveHelp')}
      </T>
      <Scanner onScan={onScan} size={size} />
      {progress.total > 0 && (
        <View style={styles.progress}>
          <ProgressBar value={progress.received / progress.total} label={t('transfer.scanned', progress)} />
          <T bold testID="scan-progress">
            {t('transfer.scanned', progress)}
          </T>
        </View>
      )}
      {failed && <T center>{t('transfer.failed')}</T>}
    </View>
  );
}

function TransferScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const [mode, setMode] = useState<Mode>('menu');
  const [done, setDone] = useState(false);
  const title = useMemo(() => ({ menu: t('settings.transfer'), send: t('transfer.send'), receive: t('transfer.receive') })[mode], [mode, t]);

  return (
    <Screen testID="transfer-screen" style={{ gap: space.lg }}>
      <View style={styles.head}>
        <Pressable
          testID="transfer-back"
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          onPress={() => (mode === 'menu' || done ? router.back() : setMode('menu'))}
          style={styles.back}
        >
          <Ionicons name="chevron-back" size={26} color={theme.text} />
        </Pressable>
        <T variant="title" accessibilityRole="header">
          {title}
        </T>
      </View>

      {done ? (
        <View style={styles.center}>
          <Ionicons name="checkmark-circle" size={64} color={theme.correct} />
          <T variant="large" bold center testID="transfer-done">
            {t('settings.importDone')}
          </T>
          <Button label={t('common.continue')} onPress={() => router.back()} />
        </View>
      ) : mode === 'menu' ? (
        <>
          <T muted>{t('transfer.intro')}</T>
          <Button testID="transfer-send" icon="qr-code-outline" label={t('transfer.send')} onPress={() => setMode('send')} />
          <Button testID="transfer-receive" kind="secondary" icon="scan-outline" label={t('transfer.receive')} onPress={() => setMode('receive')} />
          <T variant="small" muted>
            {t('transfer.note')}
          </T>
        </>
      ) : mode === 'send' ? (
        <Send />
      ) : (
        <Receive onDone={() => setDone(true)} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  back: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center', marginLeft: -space.md },
  center: { alignItems: 'center', gap: space.lg },
  progress: { alignSelf: 'stretch', alignItems: 'center', gap: space.sm, flexDirection: 'column', minHeight: 48 },
});

export default whenReady(TransferScreen);
