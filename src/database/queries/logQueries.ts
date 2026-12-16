import { type SQLiteDatabase } from 'expo-sqlite';
import {
  OperationLogEntry,
  OperationLogFilter,
  OperationsSummary,
} from '../../types';
import {
  getToday,
  getYesterday,
  getDateDaysAgo,
  getStartOfCurrentMonth,
  formatDateTime,
} from '../../utils/dateHelpers';
import { formatCurrency } from '../../utils/formatCurrency';

/**
 * Base unified query aggregating all operations from purchases, sales, case conversions,
 * stock adjustments, and system activity logs into a standardized format.
 */
function getUnifiedOperationsSql(): string {
  return `
    SELECT
      ('purchase-' || p.id) AS id,
      'purchase' AS op_type,
      p.id AS record_id,
      CASE
        WHEN p.deleted_at IS NOT NULL THEN 'deleted'
        WHEN p.updated_at IS NOT NULL AND p.updated_at != p.created_at THEN 'updated'
        ELSE 'created'
      END AS action,
      COALESCE(pt.name, 'Unknown Preform') AS item_name,
      COALESCE(pt.unit_label, 'units') AS unit_label,
      p.quantity AS quantity,
      p.rate AS rate,
      (p.quantity * p.rate) AS total_amount,
      COALESCE(p.supplier, '') AS party,
      COALESCE(p.notes, '') AS details,
      p.date AS op_date,
      COALESCE(p.created_at, p.date) AS created_at,
      p.updated_at AS updated_at,
      p.deleted_at AS deleted_at,
      COALESCE(p.deleted_at, p.updated_at, p.created_at, p.date) AS op_timestamp
    FROM purchases p
    LEFT JOIN preform_types pt ON p.preform_type_id = pt.id

    UNION ALL

    SELECT
      ('sale-' || s.id) AS id,
      'sale' AS op_type,
      s.id AS record_id,
      CASE
        WHEN s.deleted_at IS NOT NULL THEN 'deleted'
        WHEN s.updated_at IS NOT NULL AND s.updated_at != s.created_at THEN 'updated'
        ELSE 'created'
      END AS action,
      COALESCE(pt.name, 'Unknown Preform') AS item_name,
      COALESCE(pt.unit_label, 'units') AS unit_label,
      s.quantity AS quantity,
      s.rate AS rate,
      (s.quantity * s.rate) AS total_amount,
      COALESCE(s.customer, '') AS party,
      COALESCE(s.notes, '') AS details,
      s.date AS op_date,
      COALESCE(s.created_at, s.date) AS created_at,
      s.updated_at AS updated_at,
      s.deleted_at AS deleted_at,
      COALESCE(s.deleted_at, s.updated_at, s.created_at, s.date) AS op_timestamp
    FROM sales s
    LEFT JOIN preform_types pt ON s.preform_type_id = pt.id

    UNION ALL

    SELECT
      ('conversion-' || c.id) AS id,
      'conversion' AS op_type,
      c.id AS record_id,
      CASE
        WHEN c.deleted_at IS NOT NULL THEN 'deleted'
        ELSE 'created'
      END AS action,
      c.bottle_name AS item_name,
      'cases' AS unit_label,
      c.cases_quantity AS quantity,
      0 AS rate,
      0 AS total_amount,
      '' AS party,
      ('Total ' || c.total_bottles || ' bottles (' || c.bottles_per_case || '/case) | Preform: ' || c.preform_quantity || ' | Cap: ' || c.cap_quantity || CASE WHEN c.label_quantity > 0 THEN ' | Label: ' || c.label_quantity || 'kg' ELSE '' END || CASE WHEN c.notes != '' THEN ' | ' || c.notes ELSE '' END) AS details,
      c.date AS op_date,
      COALESCE(c.created_at, c.date) AS created_at,
      NULL AS updated_at,
      c.deleted_at AS deleted_at,
      COALESCE(c.deleted_at, c.created_at, c.date) AS op_timestamp
    FROM case_conversions c

    UNION ALL

    SELECT
      ('adjustment-' || sa.id) AS id,
      'adjustment' AS op_type,
      sa.id AS record_id,
      'created' AS action,
      COALESCE(pt.name, 'Unknown Preform') AS item_name,
      COALESCE(pt.unit_label, 'units') AS unit_label,
      sa.quantity_delta AS quantity,
      0 AS rate,
      0 AS total_amount,
      '' AS party,
      COALESCE(sa.reason, '') AS details,
      sa.date AS op_date,
      COALESCE(sa.created_at, sa.date) AS created_at,
      NULL AS updated_at,
      NULL AS deleted_at,
      COALESCE(sa.created_at, sa.date) AS op_timestamp
    FROM stock_adjustments sa
    LEFT JOIN preform_types pt ON sa.preform_type_id = pt.id

    UNION ALL

    SELECT
      ('system-' || al.id) AS id,
      'system' AS op_type,
      al.id AS record_id,
      al.action AS action,
      al.action_type AS item_name,
      '' AS unit_label,
      0 AS quantity,
      0 AS rate,
      0 AS total_amount,
      COALESCE(al.user_email, al.user_role, '') AS party,
      al.description AS details,
      substr(al.created_at, 1, 10) AS op_date,
      al.created_at AS created_at,
      NULL AS updated_at,
      NULL AS deleted_at,
      al.created_at AS op_timestamp
    FROM activity_logs al
  `;
}

/**
 * Retrieve operations with filtering by type, date range, search query, and soft-delete status.
 */
export async function getOperationsLogs(
  db: SQLiteDatabase,
  filter?: Partial<OperationLogFilter>,
  limit: number = 300,
  offset: number = 0
): Promise<OperationLogEntry[]> {
  const baseSql = getUnifiedOperationsSql();
  let query = `SELECT * FROM (${baseSql}) WHERE 1=1`;
  const params: any[] = [];

  // Filter by Operation Type
  if (filter?.type && filter.type !== 'all') {
    query += ' AND op_type = ?';
    params.push(filter.type);
  }

  // Filter by Deleted Only
  if (filter?.showDeletedOnly) {
    query += " AND action = 'deleted'";
  }

  // Filter by Time Range
  if (filter?.timeFilter && filter.timeFilter !== 'all') {
    const today = getToday();
    if (filter.timeFilter === 'today') {
      query += ' AND op_date = ?';
      params.push(today);
    } else if (filter.timeFilter === 'yesterday') {
      const yesterday = getYesterday();
      query += ' AND op_date = ?';
      params.push(yesterday);
    } else if (filter.timeFilter === 'week') {
      const weekAgo = getDateDaysAgo(7);
      query += ' AND op_date >= ?';
      params.push(weekAgo);
    } else if (filter.timeFilter === 'month') {
      const monthStart = getStartOfCurrentMonth();
      query += ' AND op_date >= ?';
      params.push(monthStart);
    }
  }

  // Search filter (searches item, party, notes, details, date)
  if (filter?.searchText && filter.searchText.trim() !== '') {
    const term = `%${filter.searchText.trim()}%`;
    query += ` AND (
      item_name LIKE ? OR
      party LIKE ? OR
      details LIKE ? OR
      op_date LIKE ? OR
      action LIKE ? OR
      op_type LIKE ?
    )`;
    params.push(term, term, term, term, term, term);
  }

  // Order strictly by latest timestamp and date
  query += ' ORDER BY op_timestamp DESC, op_date DESC, record_id DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  return await db.getAllAsync<OperationLogEntry>(query, params);
}

/**
 * Get summary metrics of all operations across the system.
 */
export async function getOperationsSummary(db: SQLiteDatabase): Promise<OperationsSummary> {
  const [purchases] = await db.getAllAsync<{ count: number; total: number; deleted: number }>(`
    SELECT
      COUNT(*) AS count,
      COALESCE(SUM(CASE WHEN deleted_at IS NULL THEN quantity * rate ELSE 0 END), 0) AS total,
      COALESCE(SUM(CASE WHEN deleted_at IS NOT NULL THEN 1 ELSE 0 END), 0) AS deleted
    FROM purchases
  `);

  const [sales] = await db.getAllAsync<{ count: number; total: number; deleted: number }>(`
    SELECT
      COUNT(*) AS count,
      COALESCE(SUM(CASE WHEN deleted_at IS NULL THEN quantity * rate ELSE 0 END), 0) AS total,
      COALESCE(SUM(CASE WHEN deleted_at IS NOT NULL THEN 1 ELSE 0 END), 0) AS deleted
    FROM sales
  `);

  const [conversions] = await db.getAllAsync<{ count: number; cases: number; deleted: number }>(`
    SELECT
      COUNT(*) AS count,
      COALESCE(SUM(CASE WHEN deleted_at IS NULL THEN cases_quantity ELSE 0 END), 0) AS cases,
      COALESCE(SUM(CASE WHEN deleted_at IS NOT NULL THEN 1 ELSE 0 END), 0) AS deleted
    FROM case_conversions
  `);

  const [adjustments] = await db.getAllAsync<{ count: number }>(`
    SELECT COUNT(*) AS count FROM stock_adjustments
  `);

  const purchaseCount = purchases?.count ?? 0;
  const saleCount = sales?.count ?? 0;
  const conversionCount = conversions?.count ?? 0;
  const adjustmentCount = adjustments?.count ?? 0;
  const deletedCount = (purchases?.deleted ?? 0) + (sales?.deleted ?? 0) + (conversions?.deleted ?? 0);

  return {
    totalCount: purchaseCount + saleCount + conversionCount + adjustmentCount,
    purchaseCount,
    purchaseTotalAmount: purchases?.total ?? 0,
    saleCount,
    saleTotalAmount: sales?.total ?? 0,
    conversionCount,
    conversionCases: conversions?.cases ?? 0,
    adjustmentCount,
    deletedCount,
  };
}

/**
 * Log an explicit system or administrative event.
 */
export async function logSystemActivity(
  db: SQLiteDatabase,
  actionType: string,
  action: string,
  description: string,
  details: string = '',
  userEmail: string = '',
  userRole: string = ''
): Promise<void> {
  try {
    const now = new Date().toISOString();
    await db.runAsync(
      `INSERT INTO activity_logs (action_type, action, description, details, user_email, user_role, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [actionType, action, description, details, userEmail, userRole, now]
    );
  } catch (err) {
    console.error('Failed to log system activity:', err);
  }
}

/**
 * Format operations log into a CSV string.
 */
export function exportOperationsLogCsv(entries: OperationLogEntry[]): string {
  const headers = [
    'ID',
    'Operation',
    'Status',
    'Item/Size',
    'Quantity',
    'Unit',
    'Rate (INR)',
    'Total Amount (INR)',
    'Supplier/Customer',
    'Transaction Date',
    'Recorded Time',
    'Details/Notes',
  ];

  const escapeCsv = (val: any) => {
    const str = String(val ?? '').replace(/"/g, '""');
    return `"${str}"`;
  };

  const rows = entries.map((e) => {
    const dt = formatDateTime(e.op_timestamp || e.created_at);
    return [
      escapeCsv(e.id),
      escapeCsv(e.op_type.toUpperCase()),
      escapeCsv(e.action.toUpperCase()),
      escapeCsv(e.item_name),
      escapeCsv(e.quantity),
      escapeCsv(e.unit_label),
      escapeCsv(e.rate > 0 ? e.rate.toFixed(2) : '-'),
      escapeCsv(e.total_amount > 0 ? e.total_amount.toFixed(2) : '-'),
      escapeCsv(e.party),
      escapeCsv(e.op_date),
      escapeCsv(dt.time ? `${dt.date} ${dt.time}` : dt.date),
      escapeCsv(e.details),
    ].join(',');
  });

  return [headers.join(','), ...rows].join('\r\n');
}

/**
 * Format operations log into a clean text summary.
 */
export function exportOperationsLogText(entries: OperationLogEntry[]): string {
  let text = `KB BEVERAGES - OPERATIONS AUDIT LOG\n`;
  text += `Generated on: ${new Date().toLocaleString()}\n`;
  text += `Total Records: ${entries.length}\n`;
  text += `========================================\n\n`;

  entries.forEach((e, idx) => {
    const dt = formatDateTime(e.op_timestamp || e.created_at);
    text += `${idx + 1}. [${e.op_type.toUpperCase()}] ${e.action.toUpperCase()}\n`;
    text += `   Item: ${e.item_name}\n`;
    text += `   Qty: ${e.quantity} ${e.unit_label}`;
    if (e.rate > 0) text += ` @ ${formatCurrency(e.rate)}`;
    if (e.total_amount > 0) text += ` = ${formatCurrency(e.total_amount)}`;
    text += `\n`;
    if (e.party) text += `   Party: ${e.party}\n`;
    text += `   Date & Time: ${dt.full || e.op_date}\n`;
    if (e.details) text += `   Details: ${e.details}\n`;
    if (e.deleted_at) text += `   Deleted At: ${e.deleted_at}\n`;
    text += `----------------------------------------\n`;
  });

  return text;
}
