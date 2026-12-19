import { usesSharedInventory, commitInventoryMutation } from '../../services/sharedInventory';
import { type SQLiteDatabase } from 'expo-sqlite';
import { Sale, SaleWithType, TransactionFilter } from '../../types';

export async function addSale(
  db: SQLiteDatabase,
  preformTypeId: number,
  quantity: number,
  rate: number,
  customer: string,
  date: string,
  notes: string = ''
): Promise<number> {
  if (usesSharedInventory()) return (await commitInventoryMutation(db, 'sale_create', { entries: [{ preformTypeId, quantity, rate }], customer, date, notes })).id;

  const now = new Date().toISOString();
  const result = await db.runAsync(
    `INSERT INTO sales (preform_type_id, quantity, rate, customer, date, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [preformTypeId, quantity, rate, customer, date, notes, now, now]
  );
  return result.lastInsertRowId;
}

export async function addBatchSales(
  db: SQLiteDatabase,
  entries: { preformTypeId: number; quantity: number; rate: number; notes?: string }[],
  customer: string,
  date: string,
  notes: string = ''
): Promise<number[]> {
  if (usesSharedInventory()) return (await commitInventoryMutation(db, 'sale_create', { entries, customer, date, notes })).ids;

  const ids: number[] = [];
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    for (const entry of entries) {
      if (!Number.isSafeInteger(entry.quantity) || entry.quantity <= 0 || !Number.isFinite(entry.rate) || entry.rate <= 0) {
        throw new Error('Enter a valid quantity and price for every bottle size.');
      }
      const result = await db.runAsync(
        `INSERT INTO sales (preform_type_id, quantity, rate, customer, date, notes, created_at, updated_at)
         SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7
         WHERE ?2 <=
           COALESCE((SELECT SUM(quantity) FROM purchases WHERE preform_type_id = ?1 AND deleted_at IS NULL), 0)
           - COALESCE((SELECT SUM(quantity) FROM sales WHERE preform_type_id = ?1 AND deleted_at IS NULL), 0)
           + COALESCE((SELECT SUM(quantity_delta) FROM stock_adjustments WHERE preform_type_id = ?1), 0)`,
        [entry.preformTypeId, entry.quantity, entry.rate, customer, date, entry.notes ?? notes, now]
      );
      if (result.changes !== 1) {
        throw new Error('Insufficient bottle stock for this sale. Check each size’s available stock and reduce its case quantity.');
      }
      ids.push(result.lastInsertRowId);
    }
  });
  return ids;
}

export async function updateSale(
  db: SQLiteDatabase,
  id: number,
  preformTypeId: number,
  quantity: number,
  rate: number,
  customer: string,
  date: string,
  notes: string
): Promise<void> {
  if (usesSharedInventory()) { await commitInventoryMutation(db, 'sale_update', { id, preformTypeId, quantity, rate, customer, date, notes }); return; }

  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE sales SET preform_type_id = ?, quantity = ?, rate = ?, customer = ?, date = ?, notes = ?, updated_at = ?
     WHERE id = ? AND deleted_at IS NULL`,
    [preformTypeId, quantity, rate, customer, date, notes, now, id]
  );
}

export async function softDeleteSale(db: SQLiteDatabase, id: number): Promise<void> {
  if (usesSharedInventory()) { await commitInventoryMutation(db, 'sale_delete', { id }); return; }

  const now = new Date().toISOString();
  await db.runAsync(
    'UPDATE sales SET deleted_at = ?, updated_at = ? WHERE id = ?',
    [now, now, id]
  );
}

export async function getSales(
  db: SQLiteDatabase,
  filter?: TransactionFilter,
  limit: number = 50,
  offset: number = 0
): Promise<SaleWithType[]> {
  let query = `
    SELECT s.*, pt.name as preform_name, (s.quantity * s.rate) as total
    FROM sales s
    JOIN preform_types pt ON s.preform_type_id = pt.id
    WHERE s.deleted_at IS NULL
  `;
  const params: any[] = [];

  if (filter?.dateFrom) {
    query += ' AND s.date >= ?';
    params.push(filter.dateFrom);
  }
  if (filter?.dateTo) {
    query += ' AND s.date <= ?';
    params.push(filter.dateTo);
  }
  if (filter?.preformTypeId) {
    query += ' AND s.preform_type_id = ?';
    params.push(filter.preformTypeId);
  }
  if (filter?.searchText) {
    query += ' AND (s.customer LIKE ? OR s.notes LIKE ?)';
    params.push(`%${filter.searchText}%`, `%${filter.searchText}%`);
  }

  query += ' ORDER BY s.date DESC, s.created_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  return await db.getAllAsync<SaleWithType>(query, params);
}

export async function getSaleById(db: SQLiteDatabase, id: number): Promise<SaleWithType | null> {
  return await db.getFirstAsync<SaleWithType>(
    `SELECT s.*, pt.name as preform_name, (s.quantity * s.rate) as total
     FROM sales s
     JOIN preform_types pt ON s.preform_type_id = pt.id
     WHERE s.id = ?`,
    [id]
  );
}

export async function getSalesForMonth(
  db: SQLiteDatabase,
  month: number,
  year: number
): Promise<SaleWithType[]> {
  const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
  const endMonth = month === 12 ? 1 : month + 1;
  const endYear = month === 12 ? year + 1 : year;
  const endDate = `${endYear}-${String(endMonth).padStart(2, '0')}-01`;

  return await db.getAllAsync<SaleWithType>(
    `SELECT s.*, pt.name as preform_name, (s.quantity * s.rate) as total
     FROM sales s
     JOIN preform_types pt ON s.preform_type_id = pt.id
     WHERE s.deleted_at IS NULL AND s.date >= ? AND s.date < ?
     ORDER BY s.date ASC`,
    [startDate, endDate]
  );
}

export async function getTotalSoldByType(
  db: SQLiteDatabase,
  preformTypeId: number,
  beforeDate?: string
): Promise<number> {
  let query = 'SELECT COALESCE(SUM(quantity), 0) as total FROM sales WHERE preform_type_id = ? AND deleted_at IS NULL';
  const params: any[] = [preformTypeId];
  
  if (beforeDate) {
    query += ' AND date < ?';
    params.push(beforeDate);
  }
  
  const result = await db.getFirstAsync<{ total: number }>(query, params);
  return result?.total ?? 0;
}

export async function getMonthlySalesByType(
  db: SQLiteDatabase,
  preformTypeId: number,
  month: number,
  year: number
): Promise<{ quantity: number; revenue: number }> {
  const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
  const endMonth = month === 12 ? 1 : month + 1;
  const endYear = month === 12 ? year + 1 : year;
  const endDate = `${endYear}-${String(endMonth).padStart(2, '0')}-01`;

  const result = await db.getFirstAsync<{ qty: number; revenue: number }>(
    `SELECT COALESCE(SUM(quantity), 0) as qty, COALESCE(SUM(quantity * rate), 0) as revenue
     FROM sales WHERE preform_type_id = ? AND deleted_at IS NULL AND date >= ? AND date < ?`,
    [preformTypeId, startDate, endDate]
  );
  return { quantity: result?.qty ?? 0, revenue: result?.revenue ?? 0 };
}

export async function getDailySaleTotals(
  db: SQLiteDatabase,
  days: number = 30
): Promise<{ date: string; total: number }[]> {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  const startStr = startDate.toISOString().split('T')[0];

  return await db.getAllAsync<{ date: string; total: number }>(
    `SELECT date, SUM(quantity) as total
     FROM sales WHERE deleted_at IS NULL AND date >= ?
     GROUP BY date ORDER BY date ASC`,
    [startStr]
  );
}

export async function getDailySalesByProduct(
  db: SQLiteDatabase,
  days: number = 30
): Promise<{ date: string; preform_type_id: number; preform_name: string; total: number; revenue: number }[]> {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  const startStr = startDate.toISOString().split('T')[0];

  return await db.getAllAsync<{ date: string; preform_type_id: number; preform_name: string; total: number; revenue: number }>(
    `SELECT s.date, s.preform_type_id, pt.name as preform_name, 
            SUM(s.quantity) as total, SUM(s.quantity * s.rate) as revenue
     FROM sales s
     JOIN preform_types pt ON s.preform_type_id = pt.id
     WHERE s.deleted_at IS NULL AND s.date >= ?
     GROUP BY s.date, s.preform_type_id
     ORDER BY s.date ASC`,
    [startStr]
  );
}

export async function getAvgSaleRate(
  db: SQLiteDatabase,
  preformTypeId: number,
  month?: number,
  year?: number
): Promise<number> {
  let query = `SELECT COALESCE(AVG(rate), 0) as avg_rate FROM sales 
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
