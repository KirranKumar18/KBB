import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useSQLiteContext } from 'expo-sqlite';
import { getDashboardStockSummary } from '../database/queries/inventoryQueries';
import { getDailySalesByProduct } from '../database/queries/salesQueries';
import { useAppStore } from '../store/useAppStore';
import { formatLocalDate } from '../utils/dateHelpers';

export function calendarDays(length: number) {
  const now = new Date();
  return Array.from({ length }, (_, index) =>
    formatLocalDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - length + index + 1)));
}

export function useOverview(section: 'stock' | 'sales' | 'overview') {
  const db = useSQLiteContext();
  const { stockSummaries, setStockSummaries, refreshKey } = useAppStore();
  const [sales, setSales] = useState<Awaited<ReturnType<typeof getDailySalesByProduct>>>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error' | 'refreshing'>('loading');
  const [request, setRequest] = useState(0);
  useFocusEffect(useCallback(() => {
    let active = true;
    Promise.all([
      section === 'sales' ? null : getDashboardStockSummary(db),
      section === 'stock' ? [] : getDailySalesByProduct(db, section === 'sales' ? 31 : 8),
    ]).then(([stock, rows]) => {
      if (!active) return;
      if (stock) setStockSummaries(stock);
      setSales(rows);
      setState('ready');
    }).catch(() => { if (active) setState('error'); });
    return () => { active = false; };
  }, [db, section, request, refreshKey, setStockSummaries]));

  const refresh = () => {
    setState('refreshing');
    setRequest(value => value + 1);
  };
  return { stock: stockSummaries, sales, state, refresh };
}
