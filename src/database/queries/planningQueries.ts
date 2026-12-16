import type { SQLiteDatabase } from 'expo-sqlite';

export interface PlanningStock {
  id: number;
  name: string;
  unit: string;
  onHand: number;
  minimum: number;
  usedInPeriod: number;
}

export function getPlanningStock(db: SQLiteDatabase, start: string, end: string): Promise<PlanningStock[]> {
  return db.getAllAsync<PlanningStock>(`
    WITH movements AS (
      SELECT preform_type_id AS item_id, quantity AS delta, date
      FROM purchases WHERE deleted_at IS NULL
      UNION ALL
      SELECT preform_type_id, -quantity, date FROM sales WHERE deleted_at IS NULL
      UNION ALL
      SELECT preform_type_id, quantity_delta, date FROM stock_adjustments
    ), balances AS (
      SELECT item_id, SUM(delta) AS on_hand FROM movements
      WHERE date <= ? GROUP BY item_id
    ), demand AS (
      SELECT preform_type_id AS item_id, quantity, date FROM sales WHERE deleted_at IS NULL
      UNION ALL
      SELECT preform_type_id, preform_quantity, date FROM case_conversions WHERE deleted_at IS NULL
      UNION ALL
      SELECT cap_type_id, cap_quantity, date FROM case_conversions WHERE deleted_at IS NULL
      UNION ALL
      SELECT label_type_id, label_quantity, date FROM case_conversions WHERE deleted_at IS NULL
    ), usage AS (
      SELECT item_id, SUM(quantity) AS used FROM demand
      WHERE date BETWEEN ? AND ? AND quantity > 0 GROUP BY item_id
    )
    SELECT p.id, p.name, COALESCE(NULLIF(p.unit_label, ''), 'units') AS unit,
           p.low_stock_threshold AS minimum, COALESCE(b.on_hand, 0) AS onHand,
           COALESCE(u.used, 0) AS usedInPeriod
    FROM preform_types p
    LEFT JOIN balances b ON b.item_id = p.id
    LEFT JOIN usage u ON u.item_id = p.id
    WHERE p.active = 1
    ORDER BY p.sort_order, p.name
  `, [end, start, end]);
}
