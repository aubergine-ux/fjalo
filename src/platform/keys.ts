export interface LessonKeys {
  enabled: boolean;
  onEnter: () => void;
  onNumber: (n: number) => void;
  /** Audio key of the current exercise, for Space and Shift+Space. */
  audio?: string;
}

/** Physical keyboard shortcuts exist only in the browser build (see keys.web.ts). */
export function useLessonKeys(_keys: LessonKeys): void {}
