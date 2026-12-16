import type { SQLiteDatabase } from 'expo-sqlite';
import { commitInventoryMutation, usesSharedInventory } from '../../services/sharedInventory';
import { useAppStore } from '../../store/useAppStore';

export type ProductionPlan = {
  id: number; customer: string; production_date: string; supply_date: string;
  items: Record<string, number>; notes: string; status: 'planned' | 'completed' | 'cancelled';
};
export type PlanDraft = Omit<ProductionPlan, 'id' | 'status'>;

export async function getProductionPlans(db: SQLiteDatabase) {
  const rows = await db.getAllAsync<Omit<ProductionPlan, 'items'> & { items: string }>(
    "SELECT * FROM production_plans ORDER BY CASE WHEN status='planned' THEN 0 ELSE 1 END, supply_date, id"
  );
  return rows.map(row => ({ ...row, items: JSON.parse(row.items) as Record<string, number> }));
}

export async function saveProductionPlan(db: SQLiteDatabase, plan: PlanDraft) {
  if (usesSharedInventory()) await commitInventoryMutation(db, 'plan_create', plan);
  else {
    const now = new Date().toISOString();
    await db.runAsync('INSERT INTO production_plans(customer,production_date,supply_date,items,notes,created_at,updated_at) VALUES (?,?,?,?,?,?,?)',
      plan.customer, plan.production_date, plan.supply_date, JSON.stringify(plan.items), plan.notes, now, now);
    useAppStore.getState().triggerRefresh();
  }
}

export async function finishProductionPlan(db: SQLiteDatabase, id: number, status: 'completed' | 'cancelled') {
  if (usesSharedInventory()) await commitInventoryMutation(db, 'plan_status', { id, status });
  else {
    await db.runAsync('UPDATE production_plans SET status=?,updated_at=? WHERE id=?', status, new Date().toISOString(), id);
    useAppStore.getState().triggerRefresh();
  }
}
