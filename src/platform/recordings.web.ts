/** Recording mode needs the phone's microphone and file system, so it is offered in the mobile app only. */
export const RECORDING_SUPPORTED = false;

export function recordingFile(_course: string, _key: string): { uri: string; exists: boolean } {
  return { uri: '', exists: false };
}

export function recordedNames(_course: string): Set<string> {
  return new Set();
}

export function saveRecording(_course: string, _key: string, _tempUri: string): string {
  return '';
}

export async function exportRecordings(_course: string): Promise<number | null> {
  return null;
}
