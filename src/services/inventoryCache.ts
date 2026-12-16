import type { SQLiteDatabase } from 'expo-sqlite';

type Row = Record<string, string | number | boolean | null>;
export type InventorySnapshot = {
  version: number; revision: number;
  raw_materials: Row[]; purchases: Row[]; sales: Row[];
  stock_adjustments: Row[]; case_conversions: Row[];
  production_plans?: Row[];
};

const tables = [
  { remote: 'raw_materials', local: 'preform_types', columns: 'id,name,unit_label,active,sort_order,low_stock_threshold,conversion_factor,conversion_unit_label' },
  { remote: 'purchases', local: 'purchases', columns: 'id,preform_type_id,quantity,rate,supplier,date,notes,created_at,updated_at,deleted_at' },
  { remote: 'sales', local: 'sales', columns: 'id,preform_type_id,quantity,rate,customer,date,notes,created_at,updated_at,deleted_at' },
  { remote: 'stock_adjustments', local: 'stock_adjustments', columns: 'id,preform_type_id,quantity_delta,reason,date,created_at' },
  { remote: 'case_conversions', local: 'case_conversions', columns: 'id,bottle_type_id,bottle_name,cases_quantity,bottles_per_case,total_bottles,preform_type_id,preform_name,preform_quantity,cap_type_id,cap_name,cap_quantity,label_type_id,label_name,label_quantity,date,notes,created_at,deleted_at' },
  { remote: 'production_plans', local: 'production_plans', columns: 'id,customer,production_date,supply_date,items,notes,status,created_at,updated_at' },
] as const;

const revisions = new WeakMap<SQLiteDatabase, number>();

export function validateSnapshot(value: unknown): asserts value is InventorySnapshot {
  const data = value as InventorySnapshot;
  if (!data || data.version !== 1 || !Number.isSafeInteger(data.revision) || data.revision < 0) {
    throw new Error('The shared inventory service needs its database update. Please contact the owner.');
  }
  for (const table of tables) {
    const rows = data[table.remote] ?? (table.remote === 'production_plans' ? [] : undefined);
    if (!Array.isArray(rows) || rows.some(row => !row || !Number.isSafeInteger(Number(row.id)) || Number(row.id) <= 0)
      || new Set(rows.map(row => Number(row.id))).size !== rows.length) {
      throw new Error('Shared inventory returned invalid records. Your saved cache was kept.');
    }
  }
}

// Only snapshots are copied into SQLite. Device IDs and local demo records never upload automatically.
export async function applyInventorySnapshot(db: SQLiteDatabase, data: InventorySnapshot) {
  validateSnapshot(data);
  if (data.revision < (revisions.get(db) ?? -1)) return false;
  await db.withTransactionAsync(async () => {
    for (const table of [...tables].reverse()) await db.runAsync(`DELETE FROM ${table.local}`);
    for (const table of tables) {
      const columns = table.columns.split(',');
      const sql = `INSERT INTO ${table.local} (${table.columns}) VALUES (${columns.map(() => '?').join(',')})`;
      for (const row of data[table.remote] ?? []) {
        await db.runAsync(sql, columns.map(column => column === 'items' && typeof row[column] === 'object' ? JSON.stringify(row[column]) : typeof row[column] === 'boolean' ? Number(row[column]) : row[column] ?? null));
      }
    }
    await db.runAsync("INSERT OR REPLACE INTO settings(key,value) VALUES ('cloud_revision',?)", String(data.revision));
  });
  revisions.set(db, data.revision);
  return true;
}

