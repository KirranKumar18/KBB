import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useSQLiteContext } from 'expo-sqlite';
import { getProductionPlans, type ProductionPlan } from '../database/queries/productionPlanQueries';
import { useAppStore } from '../store/useAppStore';

export function useProductionPlans() {
  const db = useSQLiteContext();
  const refreshKey = useAppStore(state => state.refreshKey);
  const [plans, setPlans] = useState<ProductionPlan[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [request, setRequest] = useState(0);
  useFocusEffect(useCallback(() => {
    let active = true;
    getProductionPlans(db).then(rows => { if (active) { setPlans(rows); setState('ready'); } })
      .catch(() => { if (active) setState('error'); });
    return () => { active = false; };
  }, [db, refreshKey, request]));
  return { plans, state, refresh: () => setRequest(value => value + 1) };
}
