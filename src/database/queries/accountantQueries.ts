import type { SQLiteDatabase } from 'expo-sqlite';

export interface AccountantTransaction {
  kind: 'Sale' | 'Purchase' | 'Adjustment';
  id: number;
  date: string;
  item: string;
  unit: string;
  quantity: number;
  rate: number | null;
  party: string;
  notes: string;
}

export function getAccountantTransactions(db: SQLiteDatabase, from: string, through: string) {
  return db.getAllAsync<AccountantTransaction>(`
    WITH entries AS (
      SELECT 'Sale' AS kind, id, date, preform_type_id, quantity, rate, customer AS party, notes
      FROM sales WHERE deleted_at IS NULL AND date BETWEEN ?1 AND ?2
      UNION ALL
      SELECT 'Purchase', id, date, preform_type_id, quantity, rate, supplier, notes
      FROM purchases WHERE deleted_at IS NULL AND date BETWEEN ?1 AND ?2
      UNION ALL
      SELECT 'Adjustment', id, date, preform_type_id, quantity_delta, NULL, '', reason
      FROM stock_adjustments WHERE date BETWEEN ?1 AND ?2
    )
    SELECT kind, e.id, e.date, COALESCE(p.name, 'Item #' || e.preform_type_id) AS item,
           COALESCE(p.unit_label, 'units') AS unit, e.quantity, e.rate, e.party, e.notes
    FROM entries e LEFT JOIN preform_types p ON p.id = e.preform_type_id
    ORDER BY e.date, e.kind, e.id
  `, [from, through]);
}
