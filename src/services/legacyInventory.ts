import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { commitInventoryMutation } from './sharedInventory';

export async function readDeviceInventory() {
  const legacy = await openDatabaseAsync('preformtracker.db');
  try {
    const tableNames = ['preform_types', 'purchases', 'sales', 'stock_adjustments', 'case_conversions'] as const;
    const inventory: Record<string, object[]> = {};
    for (const table of tableNames) {
      const exists = await legacy.getFirstAsync('SELECT name FROM sqlite_master WHERE type=? AND name=?', 'table', table);
      inventory[table] = exists ? await legacy.getAllAsync(`SELECT * FROM ${table} ORDER BY id`) : [];
    }
    return inventory;
  } finally { await legacy.closeAsync(); }
}

export async function importDeviceInventory(db: SQLiteDatabase, inventory: Record<string, object[]>) {
  await commitInventoryMutation(db, 'legacy_import', { inventory });
}
