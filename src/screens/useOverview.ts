import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useSQLiteContext } from 'expo-sqlite';
import { useAppStore } from '../store/useAppStore';
import type { StockSummary } from '../types';

export type StockBalance = Pick<StockSummary,
  'preform_type_id' | 'preform_name' | 'unit_label' | 'low_stock_threshold' | 'current_stock'>;

export function useOverview() {
  const db = useSQLiteContext();
  const refreshKey = useAppStore(state => state.refreshKey);
  const [stock, setStock] = useState<StockBalance[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error' | 'refreshing'>('loading');
  const [request, setRequest] = useState(0);

  useFocusEffect(useCallback(() => {
    let active = true;
    db.getAllAsync<StockBalance>(`
      WITH movements AS (
        SELECT preform_type_id, quantity AS delta FROM purchases WHERE deleted_at IS NULL
        UNION ALL SELECT preform_type_id, -quantity FROM sales WHERE deleted_at IS NULL
        UNION ALL SELECT preform_type_id, quantity_delta FROM stock_adjustments
      ), balances AS (
        SELECT preform_type_id, SUM(delta) AS total FROM movements GROUP BY preform_type_id
      )
      SELECT t.id AS preform_type_id, t.name AS preform_name,
             COALESCE(NULLIF(t.unit_label,''), 'units') AS unit_label, t.low_stock_threshold,
             COALESCE(b.total,0) AS current_stock
      FROM preform_types t LEFT JOIN balances b ON b.preform_type_id = t.id
      WHERE t.active = 1 ORDER BY t.sort_order, t.id
    `).then(rows => {
      if (!active) return;
      setStock(rows);
      setState('ready');
    }).catch(() => { if (active) setState('error'); });
    return () => { active = false; };
  }, [db, request, refreshKey]));

  const refresh = () => {
    setState('refreshing');
    setRequest(value => value + 1);
  };
  return { stock, state, refresh };
}
