import { create } from 'zustand';
import { type SQLiteDatabase } from 'expo-sqlite';
import { StockSummary, PreformType, TransactionFilter } from '../types';

interface AppState {
  // DB instance for background cloud sync
  db: SQLiteDatabase | null;
  setDb: (db: SQLiteDatabase) => void;

  // Dashboard data
  stockSummaries: StockSummary[];
  setStockSummaries: (summaries: StockSummary[]) => void;

  // Preform types cache
  preformTypes: PreformType[];
  setPreformTypes: (types: PreformType[]) => void;

  // Data refresh trigger
  refreshKey: number;
  triggerRefresh: () => void;

  // Purchase filter
  purchaseFilter: TransactionFilter;
  setPurchaseFilter: (filter: Partial<TransactionFilter>) => void;
  resetPurchaseFilter: () => void;

  // Sale filter
  saleFilter: TransactionFilter;
  setSaleFilter: (filter: Partial<TransactionFilter>) => void;
  resetSaleFilter: () => void;

  // UI state
  isLoading: boolean;
  setIsLoading: (loading: boolean) => void;
}

const defaultFilter: TransactionFilter = {
  dateFrom: null,
  dateTo: null,
  preformTypeId: null,
  searchText: '',
};

export const useAppStore = create<AppState>((set, get) => ({
  db: null,
  setDb: (database) => set({ db: database }),

  stockSummaries: [],
  setStockSummaries: (summaries) => set({ stockSummaries: summaries }),

  preformTypes: [],
  setPreformTypes: (types) => set({ preformTypes: types }),

  refreshKey: 0,
  triggerRefresh: () => {
    set((state) => ({ refreshKey: state.refreshKey + 1 }));
    const db = get().db;
    if (db) {
      import('../services/syncService')
        .then(({ syncWithCloud }) => {
          syncWithCloud(db).catch(() => {});
        })
        .catch(() => {});
    }
  },

  purchaseFilter: { ...defaultFilter },
  setPurchaseFilter: (filter) =>
    set((state) => ({ purchaseFilter: { ...state.purchaseFilter, ...filter } })),
  resetPurchaseFilter: () => set({ purchaseFilter: { ...defaultFilter } }),

  saleFilter: { ...defaultFilter },
  setSaleFilter: (filter) =>
    set((state) => ({ saleFilter: { ...state.saleFilter, ...filter } })),
  resetSaleFilter: () => set({ saleFilter: { ...defaultFilter } }),

  isLoading: false,
  setIsLoading: (loading) => set({ isLoading: loading }),
}));
