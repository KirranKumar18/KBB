import { SQLiteDatabase } from 'expo-sqlite';
import { supabase, isSupabaseConfigured } from './supabase';
import { useAppStore } from '../store/useAppStore';

let realtimeChannel: any = null;
let isSyncing = false;

/**
 * Full bi-directional sync between local SQLite and Supabase Cloud.
 */
export async function syncWithCloud(db: SQLiteDatabase): Promise<void> {
  if (!isSupabaseConfigured() || isSyncing) {
    return;
  }

  isSyncing = true;
  try {
    // 1. Sync Preform Types
    await syncPreformTypes(db);

    // 2. Sync Purchases
    await syncPurchases(db);

    // 3. Sync Sales
    await syncSales(db);

    // 4. Sync Stock Adjustments
    await syncStockAdjustments(db);

    // Refresh UI with latest synced stock numbers
    useAppStore.getState().triggerRefresh();
  } catch (error) {
    console.warn('Sync error (will retry automatically):', error);
  } finally {
    isSyncing = false;
  }
}

// ─── Raw Materials Sync ─────────────────────────────────────────────
async function syncPreformTypes(db: SQLiteDatabase) {
  // Pull from cloud
  const { data: remoteTypes, error } = await supabase.from('raw_materials').select('*');
  if (error || !remoteTypes) return;

  for (const item of remoteTypes) {
    await db.runAsync(
      `INSERT INTO preform_types (id, name, unit_label, active, sort_order, low_stock_threshold, conversion_factor, conversion_unit_label)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         unit_label = excluded.unit_label,
         active = excluded.active,
         sort_order = excluded.sort_order,
         low_stock_threshold = excluded.low_stock_threshold,
         conversion_factor = excluded.conversion_factor,
         conversion_unit_label = excluded.conversion_unit_label;`,
      [
        item.id,
        item.name,
        item.unit_label ?? 'units',
        item.active ? 1 : 0,
        item.sort_order ?? 0,
        item.low_stock_threshold ?? 500,
        item.conversion_factor ?? 1,
        item.conversion_unit_label ?? 'units',
      ]
    );
  }

  // Push local types that don't exist remotely
  const localTypes = await db.getAllAsync<any>('SELECT * FROM preform_types');
  const remoteIds = new Set(remoteTypes.map((r: any) => r.id));
  const toPush = localTypes.filter((l) => !remoteIds.has(l.id));

  if (toPush.length > 0) {
    const { error: pushError } = await supabase.from('raw_materials').upsert(
      toPush.map((t) => ({
        id: t.id,
        name: t.name,
        unit_label: t.unit_label,
        active: Boolean(t.active),
        sort_order: t.sort_order,
        low_stock_threshold: t.low_stock_threshold,
        conversion_factor: t.conversion_factor,
        conversion_unit_label: t.conversion_unit_label,
      }))
    );
    if (pushError) {
      console.error('[Sync] Failed to push raw_materials to Supabase:', pushError.message);
    }
  }
}

// ─── Purchases Sync ─────────────────────────────────────────────────
async function syncPurchases(db: SQLiteDatabase) {
  // Pull remote purchases
  const { data: remotePurchases, error } = await supabase.from('purchases').select('*');
  if (error || !remotePurchases) return;

  for (const item of remotePurchases) {
    await db.runAsync(
      `INSERT INTO purchases (id, preform_type_id, quantity, rate, supplier, date, notes, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         preform_type_id = excluded.preform_type_id,
         quantity = excluded.quantity,
         rate = excluded.rate,
         supplier = excluded.supplier,
         date = excluded.date,
         notes = excluded.notes,
         updated_at = excluded.updated_at,
         deleted_at = excluded.deleted_at;`,
      [
        item.id,
        item.preform_type_id,
        item.quantity,
        item.rate,
        item.supplier || '',
        item.date,
        item.notes || '',
        item.created_at,
        item.updated_at,
        item.deleted_at || null,
      ]
    );
  }

  // Push local purchases with product_name joined from preform_types
  const localPurchases = await db.getAllAsync<any>(`
    SELECT p.*, pt.name AS product_name
    FROM purchases p
    LEFT JOIN preform_types pt ON p.preform_type_id = pt.id
  `);
  const remoteIds = new Set(remotePurchases.map((r: any) => r.id));
  const toPush = localPurchases.filter((l) => !remoteIds.has(l.id));

  if (toPush.length > 0) {
    const { error: pushError } = await supabase.from('purchases').upsert(
      toPush.map((p) => ({
        id: p.id,
        preform_type_id: p.preform_type_id,
        product_name: p.product_name || '',
        quantity: p.quantity,
        rate: p.rate,
        supplier: p.supplier,
        date: p.date,
        notes: p.notes,
        created_at: p.created_at,
        updated_at: p.updated_at,
        deleted_at: p.deleted_at,
      }))
    );
    if (pushError) {
      console.error('[Sync] Failed to push purchases to Supabase:', pushError.message);
    }
  }
}

// ─── Sales Sync ─────────────────────────────────────────────────────
async function syncSales(db: SQLiteDatabase) {
  // Pull remote sales
  const { data: remoteSales, error } = await supabase.from('sales').select('*');
  if (error || !remoteSales) return;

  for (const item of remoteSales) {
    await db.runAsync(
      `INSERT INTO sales (id, preform_type_id, quantity, rate, customer, date, notes, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         preform_type_id = excluded.preform_type_id,
         quantity = excluded.quantity,
         rate = excluded.rate,
         customer = excluded.customer,
         date = excluded.date,
         notes = excluded.notes,
         updated_at = excluded.updated_at,
         deleted_at = excluded.deleted_at;`,
      [
        item.id,
        item.preform_type_id,
        item.quantity,
        item.rate,
        item.customer || '',
        item.date,
        item.notes || '',
        item.created_at,
        item.updated_at,
        item.deleted_at || null,
      ]
    );
  }

  // Push local sales with product_name
  const localSales = await db.getAllAsync<any>(`
    SELECT s.*, pt.name AS product_name
    FROM sales s
    LEFT JOIN preform_types pt ON s.preform_type_id = pt.id
  `);
  const remoteIds = new Set(remoteSales.map((r: any) => r.id));
  const toPush = localSales.filter((l) => !remoteIds.has(l.id));

  if (toPush.length > 0) {
    const { error: pushError } = await supabase.from('sales').upsert(
      toPush.map((s) => ({
        id: s.id,
        preform_type_id: s.preform_type_id,
        product_name: s.product_name || '',
        quantity: s.quantity,
        rate: s.rate,
        customer: s.customer,
        date: s.date,
        notes: s.notes,
        created_at: s.created_at,
        updated_at: s.updated_at,
        deleted_at: s.deleted_at,
      }))
    );
    if (pushError) {
      console.error('[Sync] Failed to push sales to Supabase:', pushError.message);
    }
  }
}

// ─── Stock Adjustments Sync ─────────────────────────────────────────
async function syncStockAdjustments(db: SQLiteDatabase) {
  // Pull remote adjustments
  const { data: remoteAdjustments, error } = await supabase.from('stock_adjustments').select('*');
  if (error || !remoteAdjustments) return;

  for (const item of remoteAdjustments) {
    await db.runAsync(
      `INSERT INTO stock_adjustments (id, preform_type_id, quantity_delta, reason, date, created_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         preform_type_id = excluded.preform_type_id,
         quantity_delta = excluded.quantity_delta,
         reason = excluded.reason,
         date = excluded.date;`,
      [
        item.id,
        item.preform_type_id,
        item.quantity_delta,
        item.reason || '',
        item.date,
        item.created_at,
      ]
    );
  }

  // Push local adjustments with product_name
  const localAdjustments = await db.getAllAsync<any>(`
    SELECT a.*, pt.name AS product_name
    FROM stock_adjustments a
    LEFT JOIN preform_types pt ON a.preform_type_id = pt.id
  `);
  const remoteIds = new Set(remoteAdjustments.map((r: any) => r.id));
  const toPush = localAdjustments.filter((l) => !remoteIds.has(l.id));

  if (toPush.length > 0) {
    const { error: pushError } = await supabase.from('stock_adjustments').upsert(
      toPush.map((a) => ({
        id: a.id,
        preform_type_id: a.preform_type_id,
        product_name: a.product_name || '',
        quantity_delta: a.quantity_delta,
        reason: a.reason,
        date: a.date,
        created_at: a.created_at,
      }))
    );
    if (pushError) {
      console.error('[Sync] Failed to push stock_adjustments to Supabase:', pushError.message);
    }
  }
}

// ─── Realtime Cloud Subscriptions ──────────────────────────────────
/**
 * Start listening for real-time changes made by other users (Boss or Manager).
 * Automatically updates the local database and triggers a UI refresh.
 */
export function startRealtimeSync(db: SQLiteDatabase): () => void {
  if (!isSupabaseConfigured()) {
    return () => {};
  }

  // Clean up any existing channel
  if (realtimeChannel) {
    supabase.removeChannel(realtimeChannel);
  }

  realtimeChannel = supabase
    .channel('preform-realtime-sync')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'sales' },
      async () => {
        await syncSales(db);
        useAppStore.getState().triggerRefresh();
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'purchases' },
      async () => {
        await syncPurchases(db);
        useAppStore.getState().triggerRefresh();
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'stock_adjustments' },
      async () => {
        await syncStockAdjustments(db);
        useAppStore.getState().triggerRefresh();
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'raw_materials' },
      async () => {
        await syncPreformTypes(db);
        useAppStore.getState().triggerRefresh();
      }
    )
    .subscribe();

  return () => {
    if (realtimeChannel) {
      supabase.removeChannel(realtimeChannel);
      realtimeChannel = null;
    }
  };
}
