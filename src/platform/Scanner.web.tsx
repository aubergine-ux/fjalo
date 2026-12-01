import jsQR from 'jsqr';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { T } from '../components/Text';
import { radius } from '../theme';
import type { ScannerProps } from './Scanner';

/** Browser scanner: reads frames from the camera and decodes QR codes locally. */
export function Scanner({ onScan, size }: ScannerProps) {
  const { t } = useTranslation();
  const video = useRef<HTMLVideoElement | null>(null);
  const [error, setError] = useState(false);
  const callback = useRef(onScan);
  callback.current = onScan;

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    let stopped = false;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { willReadFrequently: true });

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      } catch {
        setError(true);
        return;
      }
      if (stopped || !video.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      video.current.srcObject = stream;
      await video.current.play().catch(() => {});
      timer = setInterval(() => {
        const el = video.current;
        if (!el || !context || el.readyState < 2 || !el.videoWidth) return;
        const scale = Math.min(1, 720 / el.videoWidth);
        canvas.width = Math.round(el.videoWidth * scale);
        canvas.height = Math.round(el.videoHeight * scale);
        context.drawImage(el, 0, 0, canvas.width, canvas.height);
        const image = context.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(image.data, image.width, image.height, { inversionAttempts: 'dontInvert' });
        if (code?.data) callback.current(code.data);
      }, 120);
    })();

    return () => {
      stopped = true;
      if (timer) clearInterval(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  if (error) {
    return (
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <T center>{t('transfer.cameraNeeded')}</T>
      </View>
    );
  }
  return (
    <View testID="scanner" style={{ width: size, height: size, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: '#000' }}>
      <video ref={video} muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
    </View>
  );
}
