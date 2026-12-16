import { usesSharedInventory } from '../../services/sharedInventory';
import { type SQLiteDatabase } from 'expo-sqlite';
import { MonthlyReport, StorageInfo } from '../../types';

export async function addMonthlyReport(
  db: SQLiteDatabase,
  month: number,
  year: number,
  filePath: string
): Promise<number> {
  const now = new Date().toISOString();
  const result = await db.runAsync(
    `INSERT INTO monthly_reports (month, year, file_path, generated_at) VALUES (?, ?, ?, ?)`,
    [month, year, filePath, now]
  );
  return result.lastInsertRowId;
}

export async function getMonthlyReports(db: SQLiteDatabase): Promise<MonthlyReport[]> {
  return await db.getAllAsync<MonthlyReport>(
    'SELECT * FROM monthly_reports ORDER BY year DESC, month DESC, generated_at DESC, id DESC'
  );
}

export async function getMonthlyStockMovements(db: SQLiteDatabase) {
  return db.getAllAsync<{ monthKey: string; unit: string; quantity: number }>(`
    WITH movements AS (
      SELECT date, preform_type_id, quantity FROM purchases WHERE deleted_at IS NULL
      UNION ALL
      SELECT date, preform_type_id, -quantity FROM sales WHERE deleted_at IS NULL
      UNION ALL
      SELECT date, preform_type_id, quantity_delta FROM stock_adjustments
    )
    SELECT strftime('%Y-%m', movements.date) AS monthKey,
           COALESCE(NULLIF(TRIM(preform_types.unit_label), ''), 'units') AS unit,
           SUM(movements.quantity) AS quantity
    FROM movements
    JOIN preform_types ON preform_types.id = movements.preform_type_id
    WHERE strftime('%Y-%m', movements.date) IS NOT NULL
    GROUP BY monthKey, unit
    ORDER BY monthKey, unit
  `);
}

export async function getMonthlyReportForMonth(
  db: SQLiteDatabase,
  month: number,
  year: number
): Promise<MonthlyReport | null> {
  return await db.getFirstAsync<MonthlyReport>(
    'SELECT * FROM monthly_reports WHERE month = ? AND year = ? ORDER BY generated_at DESC LIMIT 1',
    [month, year]
  );
}

export async function deleteMonthlyReport(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM monthly_reports WHERE id = ?', [id]);
}

export async function getReportExistsForMonths(
  db: SQLiteDatabase,
  months: { month: number; year: number }[]
): Promise<Set<string>> {
  const existing = new Set<string>();
  for (const { month, year } of months) {
    const report = await getMonthlyReportForMonth(db, month, year);
    if (report) {
      existing.add(`${year}-${String(month).padStart(2, '0')}`);
    }
  }
  return existing;
}

// ─── Storage Management ────────────────────────────────────────────

export async function getStorageInfo(db: SQLiteDatabase): Promise<StorageInfo> {
  const purchaseCount = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM purchases'
  );
  const saleCount = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM sales'
  );
  const adjustmentCount = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM stock_adjustments'
  );
  const reportCount = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM monthly_reports'
  );

  // Monthly breakdown
  const monthlyBreakdown = await db.getAllAsync<{
    month: number;
    year: number;
    purchases: number;
    sales: number;
    adjustments: number;
  }>(`
    WITH months AS (
      SELECT CAST(strftime('%m', date) AS INTEGER) as month, CAST(strftime('%Y', date) AS INTEGER) as year
      FROM purchases WHERE deleted_at IS NULL
      UNION
      SELECT CAST(strftime('%m', date) AS INTEGER), CAST(strftime('%Y', date) AS INTEGER)
      FROM sales WHERE deleted_at IS NULL
      UNION
      SELECT CAST(strftime('%m', date) AS INTEGER), CAST(strftime('%Y', date) AS INTEGER)
      FROM stock_adjustments
    )
    SELECT 
      m.month, m.year,
      COALESCE((SELECT COUNT(*) FROM purchases WHERE CAST(strftime('%m', date) AS INTEGER) = m.month AND CAST(strftime('%Y', date) AS INTEGER) = m.year AND deleted_at IS NULL), 0) as purchases,
      COALESCE((SELECT COUNT(*) FROM sales WHERE CAST(strftime('%m', date) AS INTEGER) = m.month AND CAST(strftime('%Y', date) AS INTEGER) = m.year AND deleted_at IS NULL), 0) as sales,
      COALESCE((SELECT COUNT(*) FROM stock_adjustments WHERE CAST(strftime('%m', date) AS INTEGER) = m.month AND CAST(strftime('%Y', date) AS INTEGER) = m.year), 0) as adjustments
    FROM months m
    ORDER BY m.year DESC, m.month DESC
  `);

  return {
    dbSizeBytes: 0, // Will be calculated via file system
    purchaseCount: purchaseCount?.count ?? 0,
    saleCount: saleCount?.count ?? 0,
    adjustmentCount: adjustmentCount?.count ?? 0,
    reportCount: reportCount?.count ?? 0,
    monthlyBreakdown,
  };
}

export async function hardDeleteRecordsBefore(
  db: SQLiteDatabase,
  beforeDate: string
): Promise<{ purchases: number; sales: number; adjustments: number }> {
  if (usesSharedInventory()) throw new Error('Shared inventory cannot be erased from device storage settings. Export a backup or contact the owner.');

  const p = await db.runAsync('DELETE FROM purchases WHERE date < ?', [beforeDate]);
  const s = await db.runAsync('DELETE FROM sales WHERE date < ?', [beforeDate]);
  const a = await db.runAsync('DELETE FROM stock_adjustments WHERE date < ?', [beforeDate]);
  
  // Reclaim disk space
  await db.execAsync('VACUUM;');

  return {
    purchases: p.changes,
    sales: s.changes,
    adjustments: a.changes,
  };
}

export async function hardDeleteAllData(db: SQLiteDatabase): Promise<void> {
  if (usesSharedInventory()) throw new Error('Shared inventory cannot be erased from device storage settings. Export a backup or contact the owner.');

  await db.execAsync(`
    DELETE FROM receivable_receipts;
    DELETE FROM receivable_invoices;
    DELETE FROM purchases;
    DELETE FROM sales;
    DELETE FROM stock_adjustments;
    DELETE FROM case_conversions;
    DELETE FROM activity_logs;
    DELETE FROM monthly_reports;
    VACUUM;
  `);
}
