import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { serialInventoryTask } from './sharedInventory';

export async function exportInventoryBackup(db: SQLiteDatabase) {
  const bytes = await serialInventoryTask(db, () => db.serializeAsync());
  const name = `KB_Beverages_backup_${Date.now()}.db`;
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'application/octet-stream' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  const file = new File(Paths.cache, name);
  file.write(bytes);
  await Sharing.shareAsync(file.uri, { mimeType: 'application/octet-stream', dialogTitle: 'Back up inventory' });
}
