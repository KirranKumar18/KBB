import { usesSharedInventory, commitInventoryMutation } from '../../services/sharedInventory';
import { type SQLiteDatabase } from 'expo-sqlite';
import { StockAdjustment, AdjustmentWithType } from '../../types';

export async function addStockAdjustment(
  db: SQLiteDatabase,
  preformTypeId: number,
  quantityDelta: number,
  reason: string,
  date: string
): Promise<number> {
  if (usesSharedInventory()) return (await commitInventoryMutation(db, 'adjustment_create', { preformTypeId, quantityDelta, reason, date })).id;

  const now = new Date().toISOString();
  const result = await db.runAsync(
    `INSERT INTO stock_adjustments (preform_type_id, quantity_delta, reason, date, created_at)
     VALUES (?, ?, ?, ?, ?)`,
    [preformTypeId, quantityDelta, reason, date, now]
  );
  return result.lastInsertRowId;
}

export async function getAdjustments(
  db: SQLiteDatabase,
  preformTypeId?: number,
  limit: number = 50,
  offset: number = 0
): Promise<AdjustmentWithType[]> {
  let query = `
    SELECT sa.*, pt.name as preform_name
    FROM stock_adjustments sa
    JOIN preform_types pt ON sa.preform_type_id = pt.id
  `;
  const params: any[] = [];

  if (preformTypeId) {
    query += ' WHERE sa.preform_type_id = ?';
    params.push(preformTypeId);
  }

  query += ' ORDER BY sa.date DESC, sa.created_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  return await db.getAllAsync<AdjustmentWithType>(query, params);
}

export async function getAdjustmentsForMonth(
  db: SQLiteDatabase,
  month: number,
  year: number
): Promise<AdjustmentWithType[]> {
  const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
  const endMonth = month === 12 ? 1 : month + 1;
  const endYear = month === 12 ? year + 1 : year;
  const endDate = `${endYear}-${String(endMonth).padStart(2, '0')}-01`;

  return await db.getAllAsync<AdjustmentWithType>(
    `SELECT sa.*, pt.name as preform_name
     FROM stock_adjustments sa
     JOIN preform_types pt ON sa.preform_type_id = pt.id
     WHERE sa.date >= ? AND sa.date < ?
     ORDER BY sa.date ASC`,
    [startDate, endDate]
  );
}

export async function getTotalAdjustmentsByType(
  db: SQLiteDatabase,
  preformTypeId: number,
  beforeDate?: string
): Promise<number> {
  let query = 'SELECT COALESCE(SUM(quantity_delta), 0) as total FROM stock_adjustments WHERE preform_type_id = ?';
  const params: any[] = [preformTypeId];
  
  if (beforeDate) {
    query += ' AND date < ?';
    params.push(beforeDate);
  }
  
  const result = await db.getFirstAsync<{ total: number }>(query, params);
  return result?.total ?? 0;
}

export async function getMonthlyAdjustmentsByType(
  db: SQLiteDatabase,
  preformTypeId: number,
  month: number,
  year: number
): Promise<number> {
  const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
  const endMonth = month === 12 ? 1 : month + 1;
  const endYear = month === 12 ? year + 1 : year;
  const endDate = `${endYear}-${String(endMonth).padStart(2, '0')}-01`;

  const result = await db.getFirstAsync<{ total: number }>(
    `SELECT COALESCE(SUM(quantity_delta), 0) as total
     FROM stock_adjustments WHERE preform_type_id = ? AND date >= ? AND date < ?`,
    [preformTypeId, startDate, endDate]
  );
  return result?.total ?? 0;
}

export async function deleteAdjustment(db: SQLiteDatabase, id: number): Promise<void> {
  const generated = await db.getFirstAsync<{ reason: string }>('SELECT reason FROM stock_adjustments WHERE id=?', id);
  if (generated?.reason.startsWith('Automatic bottles from purchase #')) throw new Error('Edit the source purchase to update automatic bottle stock.');
  if (usesSharedInventory()) { await commitInventoryMutation(db, 'adjustment_delete', { id }); return; }

  await db.runAsync('DELETE FROM stock_adjustments WHERE id = ?', [id]);
}
