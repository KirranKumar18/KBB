import type { SQLiteDatabase } from 'expo-sqlite';
import { randomUUID } from 'expo-crypto';
import { supabase, isSupabaseConfigured } from './supabase';
import { useAuthStore } from '../store/useAuthStore';
import { useAppStore } from '../store/useAppStore';

export function usesSharedInventory() {
  const { user, isAuthenticated } = useAuthStore.getState();
  return isAuthenticated && !!user && !user.id.startsWith('demo-');
}

import { applyInventorySnapshot, validateSnapshot } from './inventoryCache';

const queues = new WeakMap<SQLiteDatabase, Promise<unknown>>();
const requests = new Map<string, string>();

export function serialInventoryTask<T>(db: SQLiteDatabase, task: () => Promise<T>): Promise<T> {
  const next = (queues.get(db) ?? Promise.resolve()).catch(() => {}).then(task);
  queues.set(db, next);
  return next;
}

function requireSession() {
  if (!usesSharedInventory()) throw new Error('Sign in with your staff account to use shared inventory.');
  if (!isSupabaseConfigured()) throw new Error('The Supabase project is not configured. Please contact the owner.');
  return useAuthStore.getState().user!.id;
}

function errorMessage(error: { message?: string; code?: string }) {
  if (error.code === 'PGRST202') return 'The shared inventory database update has not been applied yet. Please contact the owner.';
  if (/fetch|network|failed to send|timeout/i.test(error.message ?? '')) return 'Couldn’t reach shared inventory. Check your connection and retry. Your entries are still here.';
  return error.message || 'Shared inventory could not be updated. Please retry.';
}

export async function pullSharedInventory(db: SQLiteDatabase) {
  const userId = requireSession();
  return serialInventoryTask(db, async () => {
    const { data, error } = await timedRequest(signal => supabase.rpc('kbb_inventory_snapshot').abortSignal(signal));
    if (error) throw new Error(errorMessage(error));
    if (useAuthStore.getState().user?.id !== userId) return;
    validateSnapshot(data);
    if (await applyInventorySnapshot(db, data)) useAppStore.getState().triggerRefresh();
  });
}

export async function commitInventoryMutation(db: SQLiteDatabase, operation: string, payload: object): Promise<{ id: number; ids: number[] }> {
  const userId = requireSession();
  const key = JSON.stringify([userId, operation, payload]);
  const requestId = requests.get(key) ?? randomUUID();
  requests.set(key, requestId);
  return serialInventoryTask(db, async () => {
    if (useAuthStore.getState().user?.id !== userId) throw new Error('Your session changed. Sign in again to refresh inventory.');
    const saved = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key=?', `pending_inventory:${key}`);
    const durableId = saved?.value ?? requestId;
    await db.runAsync('INSERT OR REPLACE INTO settings(key,value) VALUES (?,?)', `pending_inventory:${key}`, durableId);
    const rpc = operation.startsWith('plan_') ? 'kbb_production_plan_mutate' : 'kbb_inventory_mutate';
    const { data, error } = await timedRequest(signal => supabase.rpc(rpc, { request_id: durableId, operation, payload }).abortSignal(signal));
    if (error) throw new Error(errorMessage(error));
    if (useAuthStore.getState().user?.id !== userId) throw new Error('Your session changed. Sign in again to refresh the inventory.');
    validateSnapshot(data?.snapshot);
    if (await applyInventorySnapshot(db, data.snapshot)) useAppStore.getState().triggerRefresh();
    await db.runAsync('DELETE FROM settings WHERE key=?', `pending_inventory:${key}`);
    // Retain the UUID on uncertain failures so retrying cannot record the same sale twice.
    requests.delete(key);
    return data.result;
  });
}

async function timedRequest<T>(request: (signal: AbortSignal) => PromiseLike<T>): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try { return await request(controller.signal); }
  finally { clearTimeout(timer); }
}
