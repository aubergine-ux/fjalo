import { store } from '../state/store';

export function backupFileName(now = new Date()): string {
  return `fjalo-backup-${now.toISOString().slice(0, 10)}.json`;
}

export async function exportBackup(): Promise<void> {
  const data = await store.exportBackup();
  const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = backupFileName();
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function importBackup(): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return resolve(false);
      try {
        await store.importBackup(await file.text());
        resolve(true);
      } catch (e) {
        reject(e);
      }
    };
    input.oncancel = () => resolve(false);
    input.click();
  });
}
