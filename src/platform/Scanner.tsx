import { CameraView, useCameraPermissions } from 'expo-camera';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '../components/Button';
import { T } from '../components/Text';
import { radius, space } from '../theme';

export interface ScannerProps {
  onScan: (text: string) => void;
  size: number;
}

/** Live camera view that reports every QR code it sees. */
export function Scanner({ onScan, size }: ScannerProps) {
  const { t } = useTranslation();
  const [permission, request] = useCameraPermissions();

  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) request();
  }, [permission, request]);

  if (!permission?.granted) {
    return (
      <View style={[styles.box, { width: size, height: size }]}>
        <T center>{t('transfer.cameraNeeded')}</T>
        <Button kind="secondary" label={t('transfer.allowCamera')} onPress={request} />
      </View>
    );
  }
  return (
    <View style={[styles.frame, { width: size, height: size }]} testID="scanner">
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={(result) => onScan(result.data)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: radius.xl, overflow: 'hidden', backgroundColor: '#000' },
  box: { alignItems: 'center', justifyContent: 'center', gap: space.md, padding: space.lg },
});
