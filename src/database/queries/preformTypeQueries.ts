import { usesSharedInventory, commitInventoryMutation } from '../../services/sharedInventory';
import { type SQLiteDatabase } from 'expo-sqlite';
import { PreformType } from '../../types';

export async function getAllPreformTypes(db: SQLiteDatabase): Promise<PreformType[]> {
  return await db.getAllAsync<PreformType>(
    'SELECT * FROM preform_types WHERE active = 1 ORDER BY sort_order ASC'
  );
}

export async function getAllPreformTypesIncludingInactive(db: SQLiteDatabase): Promise<PreformType[]> {
  return await db.getAllAsync<PreformType>(
    'SELECT * FROM preform_types ORDER BY sort_order ASC'
  );
}

export async function getPreformTypeById(db: SQLiteDatabase, id: number): Promise<PreformType | null> {
  return await db.getFirstAsync<PreformType>(
    'SELECT * FROM preform_types WHERE id = ?',
    [id]
  );
}

export async function addPreformType(
  db: SQLiteDatabase,
  name: string,
  unitLabel: string = 'units',
  lowStockThreshold: number = 500,
  conversionFactor: number = 1,
  conversionUnitLabel: string = 'units'
): Promise<number> {
  if (usesSharedInventory()) return (await commitInventoryMutation(db, 'material_create', { name, unitLabel, lowStockThreshold, conversionFactor, conversionUnitLabel })).id;

  const maxOrder = await db.getFirstAsync<{ max_order: number | null }>(
    'SELECT MAX(sort_order) as max_order FROM preform_types'
  );
  const sortOrder = (maxOrder?.max_order ?? 0) + 1;

  const result = await db.runAsync(
    `INSERT INTO preform_types (name, unit_label, sort_order, low_stock_threshold, conversion_factor, conversion_unit_label)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [name, unitLabel, sortOrder, lowStockThreshold, conversionFactor, conversionUnitLabel]
  );
  return result.lastInsertRowId;
}

export async function updatePreformType(
  db: SQLiteDatabase,
  id: number,
  updates: Partial<Pick<PreformType, 'name' | 'unit_label' | 'low_stock_threshold' | 'conversion_factor' | 'conversion_unit_label' | 'active' | 'sort_order'>>
): Promise<void> {
  if (usesSharedInventory()) { await commitInventoryMutation(db, 'material_update', { id, updates }); return; }

  const fields: string[] = [];
  const values: any[] = [];

  if (updates.name !== undefined) { fields.push('name = ?'); values.push(updates.name); }
  if (updates.unit_label !== undefined) { fields.push('unit_label = ?'); values.push(updates.unit_label); }
  if (updates.low_stock_threshold !== undefined) { fields.push('low_stock_threshold = ?'); values.push(updates.low_stock_threshold); }
  if (updates.conversion_factor !== undefined) { fields.push('conversion_factor = ?'); values.push(updates.conversion_factor); }
  if (updates.conversion_unit_label !== undefined) { fields.push('conversion_unit_label = ?'); values.push(updates.conversion_unit_label); }
  if (updates.active !== undefined) { fields.push('active = ?'); values.push(updates.active); }
  if (updates.sort_order !== undefined) { fields.push('sort_order = ?'); values.push(updates.sort_order); }

  if (fields.length === 0) return;

  values.push(id);
  await db.runAsync(
    `UPDATE preform_types SET ${fields.join(', ')} WHERE id = ?`,
    values
  );
}

export async function deactivatePreformType(db: SQLiteDatabase, id: number): Promise<void> {
  if (usesSharedInventory()) { await commitInventoryMutation(db, 'material_update', { id, updates: { active: 0 } }); return; }

  await db.runAsync('UPDATE preform_types SET active = 0 WHERE id = ?', [id]);
}

export async function reactivatePreformType(db: SQLiteDatabase, id: number): Promise<void> {
  if (usesSharedInventory()) { await commitInventoryMutation(db, 'material_update', { id, updates: { active: 1 } }); return; }

  await db.runAsync('UPDATE preform_types SET active = 1 WHERE id = ?', [id]);
}
