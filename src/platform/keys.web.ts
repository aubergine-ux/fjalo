import { useEffect, useRef } from 'react';
import { playItem } from './audio';
import type { LessonKeys } from './keys';

/**
 * Lesson shortcuts: Enter checks or continues, number keys pick an option,
 * Space replays the audio and Shift+Space plays it slowly.
 */
export function useLessonKeys(keys: LessonKeys): void {
  const latest = useRef(keys);
  latest.current = keys;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = latest.current;
      if (!k.enabled || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const typing = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');

      if (e.key === 'Enter') {
        e.preventDefault();
        k.onEnter();
        return;
      }
      if (typing) return;
      if (e.key === ' ' && k.audio) {
        e.preventDefault();
        playItem(k.audio, { slow: e.shiftKey });
        return;
      }
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        k.onNumber(e.key === '0' ? 10 : Number(e.key));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
