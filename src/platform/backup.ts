import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { store } from '../state/store';

export function backupFileName(now = new Date()): string {
  return `fjalo-backup-${now.toISOString().slice(0, 10)}.json`;
}

/** Writes the backup to a temporary file and opens the system share sheet. */
export async function exportBackup(): Promise<void> {
  const data = await store.exportBackup();
  const file = new File(Paths.cache, backupFileName());
  if (file.exists) file.delete();
  file.create();
  file.write(JSON.stringify(data));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Fjalo', UTI: 'public.json' });
}

/** Lets the learner pick a backup file. Resolves false when they cancel; throws when the file is not a backup. */
export async function importBackup(): Promise<boolean> {
  const picked = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (picked.canceled || !picked.assets[0]) return false;
  const text = await new File(picked.assets[0].uri).text();
  await store.importBackup(text);
  return true;
}
