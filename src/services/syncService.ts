import { AppState, Platform } from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';
import { supabase } from './supabase';
import { pullSharedInventory, usesSharedInventory } from './sharedInventory';
import { useInventoryConnection } from './inventoryConnection';
import { useAuthStore } from '../store/useAuthStore';

export async function syncWithCloud(db: SQLiteDatabase): Promise<void> {
  if (!usesSharedInventory()) return;
  const userId = useAuthStore.getState().user?.id;
  try {
    await pullSharedInventory(db);
    if (useAuthStore.getState().user?.id !== userId) return;
    useInventoryConnection.setState({ hydrated: true, state: useInventoryConnection.getState().realtimeConnected ? 'live' : 'reconnecting', message: null, lastSyncedAt: Date.now() });
  } catch (error) {
    if (useAuthStore.getState().user?.id !== userId) return;
    useInventoryConnection.setState({ state: 'error', message: error instanceof Error ? error.message : 'Could not refresh shared inventory.' });
    throw error;
  }
}

export function startRealtimeSync(db: SQLiteDatabase): () => void {
  if (!usesSharedInventory()) return () => {};
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pulling = false;
  let again = false;
  let connected = false;
  useInventoryConnection.setState({ state: 'connecting', hydrated: false, message: null, lastSyncedAt: null, realtimeConnected: false });
  const refresh = async () => {
    if (stopped) return;
    if (pulling) { again = true; return; }
    pulling = true;
    try {
      await syncWithCloud(db);
      if (!stopped) useInventoryConnection.setState({ state: connected ? 'live' : 'reconnecting' });
    } catch { /* Error and retained cache are exposed by the connection banner. */ }
    finally {
      pulling = false;
      if (!stopped && again) { again = false; void refresh(); }
    }
  };
  const schedule = () => {
    if (stopped) return;
    clearTimeout(timer);
    timer = setTimeout(() => { void refresh(); }, 120);
  };
  const channel = supabase.channel('kbb-shared-inventory')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'kbb_inventory_meta' }, schedule)
    .subscribe(status => {
      if (stopped) return;
      connected = status === 'SUBSCRIBED';
      useInventoryConnection.setState({ realtimeConnected: connected });
      if (connected) { void refresh(); }
      else if (['CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED'].includes(status)) {
        useInventoryConnection.setState({ state: 'reconnecting', message: 'Reconnecting to live inventory. Saved changes are checked regularly.' });
      }
    });
  void refresh();
  // Reconcile missed events on resume and during Realtime outages. These reads never upload data.
  const foreground = AppState.addEventListener('change', state => { if (state === 'active') { supabase.auth.startAutoRefresh(); void refresh(); } else if (Platform.OS !== 'web') supabase.auth.stopAutoRefresh(); });
  const polling = setInterval(() => { if (AppState.currentState === 'active') void refresh(); }, 30000);
  const online = () => { void refresh(); };
  if (Platform.OS === 'web') window.addEventListener('online', online);
  return () => {
    stopped = true;
    clearTimeout(timer);
    clearInterval(polling);
    foreground.remove();
    if (Platform.OS === 'web') window.removeEventListener('online', online);
    void supabase.removeChannel(channel);
  };
}
