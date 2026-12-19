import { refreshAutomaticBottles } from './automaticBottleQueries';
import { usesSharedInventory, commitInventoryMutation } from '../../services/sharedInventory';
import { type SQLiteDatabase } from 'expo-sqlite';
import { Purchase, PurchaseWithType, TransactionFilter } from '../../types';

export async function addPurchase(
  db: SQLiteDatabase,
  preformTypeId: number,
  quantity: number,
  rate: number,
  supplier: string,
  date: string,
  notes: string = ''
): Promise<number> {
  if (usesSharedInventory()) return (await commitInventoryMutation(db, 'purchase_create', { entries: [{ preformTypeId, quantity, rate }], supplier, date, notes })).id;

  return (await addBatchPurchases(db, [{ preformTypeId, quantity, rate }], supplier, date, notes))[0];
}

export async function addBatchPurchases(
  db: SQLiteDatabase,
  entries: { preformTypeId: number; quantity: number; rate: number }[],
  supplier: string,
  date: string,
  notes: string = ''
): Promise<number[]> {
  if (usesSharedInventory()) return (await commitInventoryMutation(db, 'purchase_create', { entries, supplier, date, notes })).ids;

  const ids: number[] = [];
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    for (const entry of entries) {
      const result = await db.runAsync(
        `INSERT INTO purchases (preform_type_id, quantity, rate, supplier, date, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [entry.preformTypeId, entry.quantity, entry.rate, supplier, date, notes, now, now]
      );
      await refreshAutomaticBottles(db, result.lastInsertRowId, true);
      ids.push(result.lastInsertRowId);
    }
  });
  return ids;
}

export async function updatePurchase(
  db: SQLiteDatabase,
  id: number,
  preformTypeId: number,
  quantity: number,
  rate: number,
  supplier: string,
  date: string,
  notes: string
): Promise<void> {
  if (usesSharedInventory()) { await commitInventoryMutation(db, 'purchase_update', { id, preformTypeId, quantity, rate, supplier, date, notes }); return; }

  await db.withTransactionAsync(async () => {
    const now = new Date().toISOString();
    await db.runAsync(
      `UPDATE purchases SET preform_type_id = ?, quantity = ?, rate = ?, supplier = ?, date = ?, notes = ?, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL`,
      [preformTypeId, quantity, rate, supplier, date, notes, now, id]
    );
    await refreshAutomaticBottles(db, id);
  });
}

export async function softDeletePurchase(db: SQLiteDatabase, id: number): Promise<void> {
  if (usesSharedInventory()) { await commitInventoryMutation(db, 'purchase_delete', { id }); return; }

  await db.withTransactionAsync(async () => {
    const now = new Date().toISOString();
    await db.runAsync(
      'UPDATE purchases SET deleted_at = ?, updated_at = ? WHERE id = ?',
      [now, now, id]
    );
    await refreshAutomaticBottles(db, id);
  });
}

export async function getPurchases(
  db: SQLiteDatabase,
  filter?: TransactionFilter,
  limit: number = 50,
  offset: number = 0
): Promise<PurchaseWithType[]> {
  let query = `
    SELECT p.*, pt.name as preform_name, (p.quantity * p.rate) as total
    FROM purchases p
    JOIN preform_types pt ON p.preform_type_id = pt.id
    WHERE p.deleted_at IS NULL
  `;
  const params: any[] = [];

  if (filter?.dateFrom) {
    query += ' AND p.date >= ?';
    params.push(filter.dateFrom);
  }
  if (filter?.dateTo) {
    query += ' AND p.date <= ?';
    params.push(filter.dateTo);
  }
  if (filter?.preformTypeId) {
    query += ' AND p.preform_type_id = ?';
    params.push(filter.preformTypeId);
  }
  if (filter?.searchText) {
    query += ' AND (p.supplier LIKE ? OR p.notes LIKE ?)';
    params.push(`%${filter.searchText}%`, `%${filter.searchText}%`);
  }

  query += ' ORDER BY p.date DESC, p.created_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  return await db.getAllAsync<PurchaseWithType>(query, params);
}

export async function getPurchaseById(db: SQLiteDatabase, id: number): Promise<PurchaseWithType | null> {
  return await db.getFirstAsync<PurchaseWithType>(
    `SELECT p.*, pt.name as preform_name, (p.quantity * p.rate) as total
     FROM purchases p
     JOIN preform_types pt ON p.preform_type_id = pt.id
     WHERE p.id = ?`,
    [id]
  );
}

export async function getPurchasesForMonth(
  db: SQLiteDatabase,
  month: number,
  year: number
): Promise<PurchaseWithType[]> {
  const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
  const endMonth = month === 12 ? 1 : month + 1;
  const endYear = month === 12 ? year + 1 : year;
  const endDate = `${endYear}-${String(endMonth).padStart(2, '0')}-01`;

  return await db.getAllAsync<PurchaseWithType>(
    `SELECT p.*, pt.name as preform_name, (p.quantity * p.rate) as total
     FROM purchases p
     JOIN preform_types pt ON p.preform_type_id = pt.id
     WHERE p.deleted_at IS NULL AND p.date >= ? AND p.date < ?
     ORDER BY p.date ASC`,
    [startDate, endDate]
  );
}

export async function getTotalPurchasedByType(
  db: SQLiteDatabase,
  preformTypeId: number,
  beforeDate?: string
): Promise<number> {
  let query = 'SELECT COALESCE(SUM(quantity), 0) as total FROM purchases WHERE preform_type_id = ? AND deleted_at IS NULL';
  const params: any[] = [preformTypeId];
  
  if (beforeDate) {
    query += ' AND date < ?';
    params.push(beforeDate);
  }
  
  const result = await db.getFirstAsync<{ total: number }>(query, params);
  return result?.total ?? 0;
}

export async function getMonthlyPurchasesByType(
  db: SQLiteDatabase,
  preformTypeId: number,
  month: number,
  year: number
): Promise<{ quantity: number; cost: number }> {
  const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
  const endMonth = month === 12 ? 1 : month + 1;
  const endYear = month === 12 ? year + 1 : year;
  const endDate = `${endYear}-${String(endMonth).padStart(2, '0')}-01`;

  const result = await db.getFirstAsync<{ qty: number; cost: number }>(
    `SELECT COALESCE(SUM(quantity), 0) as qty, COALESCE(SUM(quantity * rate), 0) as cost
     FROM purchases WHERE preform_type_id = ? AND deleted_at IS NULL AND date >= ? AND date < ?`,
    [preformTypeId, startDate, endDate]
  );
  return { quantity: result?.qty ?? 0, cost: result?.cost ?? 0 };
}

export async function getDailyPurchaseTotals(
  db: SQLiteDatabase,
  days: number = 30
): Promise<{ date: string; total: number }[]> {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  const startStr = startDate.toISOString().split('T')[0];

  return await db.getAllAsync<{ date: string; total: number }>(
    `SELECT date, SUM(quantity) as total
     FROM purchases WHERE deleted_at IS NULL AND date >= ?
     GROUP BY date ORDER BY date ASC`,
    [startStr]
  );
}

export async function getAvgPurchaseRate(
  db: SQLiteDatabase,
  preformTypeId: number,
  month?: number,
  year?: number
): Promise<number> {
  let query = `SELECT COALESCE(AVG(rate), 0) as avg_rate FROM purchases 
               WHERE preform_type_id = ? AND deleted_at IS NULL`;
  const params: any[] = [preformTypeId];

  if (month && year) {
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endMonth = month === 12 ? 1 : month + 1;
    const endYear = month === 12 ? year + 1 : year;
    const endDate = `${endYear}-${String(endMonth).padStart(2, '0')}-01`;
    query += ' AND date >= ? AND date < ?';
    params.push(startDate, endDate);
  }

  const result = await db.getFirstAsync<{ avg_rate: number }>(query, params);
  return result?.avg_rate ?? 0;
}
