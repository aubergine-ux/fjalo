import { Directory, File, Paths } from 'expo-file-system';
import { audioName } from '../content/audioName';

export const RECORDING_SUPPORTED = true;

function folder(course: string): Directory {
  const dir = new Directory(Paths.document, 'recordings', course);
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}

export function recordingFile(course: string, key: string): File {
  return new File(folder(course), `${audioName(key)}.m4a`);
}

export function recordedNames(course: string): Set<string> {
  return new Set(
    folder(course)
      .list()
      .filter((f): f is File => f instanceof File)
      .map((f) => f.name.replace(/\.m4a$/, '')),
  );
}

/** Moves a finished recording into place under its final name, replacing an earlier take. */
export function saveRecording(course: string, key: string, tempUri: string): string {
  const target = recordingFile(course, key);
  if (target.exists) target.delete();
  new File(tempUri).move(target);
  return target.uri;
}

/**
 * Copies every recording of a course into a folder the speaker picks.
 * Returns the number of files written, or null when the picker was cancelled.
 */
export async function exportRecordings(course: string): Promise<number | null> {
  let destination: Directory;
  try {
    destination = await Directory.pickDirectoryAsync();
  } catch {
    return null;
  }
  let count = 0;
  for (const entry of folder(course).list()) {
    if (!(entry instanceof File)) continue;
    const out = destination.createFile(entry.name, 'audio/mp4');
    out.write(await entry.bytes());
    count++;
  }
  return count;
}
