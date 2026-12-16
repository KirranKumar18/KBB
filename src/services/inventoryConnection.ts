import { create } from 'zustand';

type Connection = {
  state: 'connecting' | 'live' | 'reconnecting' | 'error';
  hydrated: boolean;
  message: string | null;
  lastSyncedAt: number | null;
  realtimeConnected: boolean;
};

export const useInventoryConnection = create<Connection>(() => ({
  state: 'connecting', hydrated: false, message: null, lastSyncedAt: null, realtimeConnected: false,
}));
