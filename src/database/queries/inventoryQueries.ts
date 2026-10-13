import { type SQLiteDatabase } from 'expo-sqlite';
import { StockSummary } from '../../types';
import { getAllPreformTypes } from './preformTypeQueries';
import { getTotalPurchasedByType, getMonthlyPurchasesByType, getAvgPurchaseRate } from './purchaseQueries';
import { getTotalSoldByType, getMonthlySalesByType, getAvgSaleRate } from './salesQueries';
import { getTotalAdjustmentsByType, getMonthlyAdjustmentsByType } from './adjustmentQueries';

/**
 * Calculate current stock for a single preform type.
 * Current Stock = Total Purchases − Total Sales + Total Adjustments
 */
export async function getCurrentStock(
  db: SQLiteDatabase,
  preformTypeId: number
): Promise<number> {
  const totalPurchased = await getTotalPurchasedByType(db, preformTypeId);
  const totalSold = await getTotalSoldByType(db, preformTypeId);
  const totalAdjustments = await getTotalAdjustmentsByType(db, preformTypeId);
  return totalPurchased - totalSold + totalAdjustments;
}

/**
 * Get opening stock for a given month (stock before that month started).
 */
export async function getOpeningStock(
  db: SQLiteDatabase,
  preformTypeId: number,
  month: number,
  year: number
): Promise<number> {
  const beforeDate = `${year}-${String(month).padStart(2, '0')}-01`;
  const totalPurchased = await getTotalPurchasedByType(db, preformTypeId, beforeDate);
  const totalSold = await getTotalSoldByType(db, preformTypeId, beforeDate);
  const totalAdjustments = await getTotalAdjustmentsByType(db, preformTypeId, beforeDate);
  return totalPurchased - totalSold + totalAdjustments;
}

/**
 * Get full stock summary for all active preform types (dashboard data).
 */
export async function getDashboardStockSummary(db: SQLiteDatabase): Promise<StockSummary[]> {
  const types = await getAllPreformTypes(db);
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const summaries: StockSummary[] = [];

  for (const type of types) {
    const totalPurchased = await getTotalPurchasedByType(db, type.id);
    const totalSold = await getTotalSoldByType(db, type.id);
    const totalAdjustments = await getTotalAdjustmentsByType(db, type.id);
    const currentStock = totalPurchased - totalSold + totalAdjustments;

    const monthPurchases = await getMonthlyPurchasesByType(db, type.id, currentMonth, currentYear);
    const monthSales = await getMonthlySalesByType(db, type.id, currentMonth, currentYear);
    const monthAdjustments = await getMonthlyAdjustmentsByType(db, type.id, currentMonth, currentYear);

    const avgPurchaseRate = await getAvgPurchaseRate(db, type.id);
    const avgSaleRate = await getAvgSaleRate(db, type.id);

    summaries.push({
      preform_type_id: type.id,
      preform_name: type.name,
      unit_label: type.unit_label || 'units',
      current_stock: currentStock,
      month_purchases: monthPurchases.quantity,
      month_sales: monthSales.quantity,
      month_adjustments: monthAdjustments,
      low_stock_threshold: type.low_stock_threshold,
      avg_purchase_rate: avgPurchaseRate,
      avg_sale_rate: avgSaleRate,
    });
  }

  return summaries;
}

/**
 * Get stock level color based on threshold.
 */
export function getStockColor(
  currentStock: number,
  threshold: number
): 'green' | 'yellow' | 'red' {
  if (threshold <= 0) return 'green';
  const ratio = currentStock / threshold;
  if (ratio >= 0.7) return 'green';
  if (ratio >= 0.3) return 'yellow';
  return 'red';
}
