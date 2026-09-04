import { type SQLiteDatabase } from 'expo-sqlite';

export async function getSetting(db: SQLiteDatabase, key: string): Promise<string | null> {
  const result = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM settings WHERE key = ?',
    [key]
  );
  return result?.value ?? null;
}

export async function setSetting(db: SQLiteDatabase, key: string, value: string): Promise<void> {
  await db.runAsync(
    'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
    [key, value]
  );
}

export async function getSettingBool(db: SQLiteDatabase, key: string): Promise<boolean> {
  const val = await getSetting(db, key);
  return val === 'true';
}

export async function setSettingBool(db: SQLiteDatabase, key: string, value: boolean): Promise<void> {
  await setSetting(db, key, value ? 'true' : 'false');
}

export async function deleteSetting(db: SQLiteDatabase, key: string): Promise<void> {
  await db.runAsync('DELETE FROM settings WHERE key = ?', [key]);
}
