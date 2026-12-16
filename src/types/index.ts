// ─── Database Row Types ─────────────────────────────────────────────

export interface PreformType {
  id: number;
  name: string;
  unit_label: string;
  active: number; // 0 | 1 (SQLite boolean)
  sort_order: number;
  low_stock_threshold: number;
  conversion_factor: number;
  conversion_unit_label: string;
}

export interface Purchase {
  id: number;
  preform_type_id: number;
  quantity: number;
  rate: number;
  supplier: string;
  date: string; // ISO date string
  notes: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface Sale {
  id: number;
  preform_type_id: number;
  quantity: number;
  rate: number;
  customer: string;
  date: string;
  notes: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface StockAdjustment {
  id: number;
  preform_type_id: number;
  quantity_delta: number;
  reason: string;
  date: string;
  created_at: string;
}

export interface CaseConversion {
  id: number;
  bottle_type_id: number;
  bottle_name: string;
  cases_quantity: number;
  bottles_per_case: number;
  total_bottles: number;
  preform_type_id: number | null;
  preform_name: string;
  preform_quantity: number;
  cap_type_id: number | null;
  cap_name: string;
  cap_quantity: number;
  label_type_id: number | null;
  label_name: string | null;
  label_quantity: number;
  date: string;
  notes: string;
  created_at: string;
  deleted_at: string | null;
}

export interface MonthlyReport {
  id: number;
  month: number;
  year: number;
  file_path: string;
  generated_at: string;
}

export interface Setting {
  key: string;
  value: string;
}

// ─── Auth & Role Types ──────────────────────────────────────────────

export type UserRole = 'boss' | 'manager';

export interface AppUser {
  id: string;
  email: string;
  name?: string;
  role: UserRole;
}

// ─── Computed / View Types ──────────────────────────────────────────

export interface StockSummary {
  preform_type_id: number;
  preform_name: string;
  unit_label?: string;
  current_stock: number;
  month_purchases: number;
  month_sales: number;
  month_adjustments: number;
  low_stock_threshold: number;
  avg_purchase_rate: number;
  avg_sale_rate: number;
}

export interface PurchaseWithType extends Purchase {
  preform_name: string;
  total: number;
}

export interface SaleWithType extends Sale {
  preform_name: string;
  total: number;
}

export interface AdjustmentWithType extends StockAdjustment {
  preform_name: string;
}

export interface MonthlyReportSummaryRow {
  preform_name: string;
  opening_stock: number;
  total_purchased: number;
  total_sold: number;
  total_adjustments: number;
  closing_stock: number;
  total_purchase_cost: number;
  total_sales_revenue: number;
  gross_margin: number;
}

// ─── Form Types ─────────────────────────────────────────────────────

export interface PurchaseFormEntry {
  preform_type_id: number;
  quantity: string;
  rate: string;
}

export interface SaleFormEntry {
  preform_type_id: number;
  quantity: string;
  rate: string;
}

// ─── Filter Types ───────────────────────────────────────────────────

export interface TransactionFilter {
  dateFrom: string | null;
  dateTo: string | null;
  preformTypeId: number | null;
  searchText: string;
}

// ─── Theme Types ────────────────────────────────────────────────────

export type ThemeMode = 'light' | 'dark';

export interface ThemeColors {
  primary: string;
  primaryLight: string;
  primaryDark: string;
  accent: string;
  accentLight: string;
  background: string;
  surface: string;
  surfaceElevated: string;
  card: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  border: string;
  borderLight: string;
  error: string;
  errorLight: string;
  success: string;
  successLight: string;
  warning: string;
  warningLight: string;
  stockGreen: string;
  stockYellow: string;
  stockRed: string;
  tabBar: string;
  tabBarBorder: string;
  statusBar: string;
  gradient: string[];
  shadow: string;
}

// ─── Storage Info ───────────────────────────────────────────────────

export interface StorageInfo {
  dbSizeBytes: number;
  purchaseCount: number;
  saleCount: number;
  adjustmentCount: number;
  reportCount: number;
  monthlyBreakdown: {
    month: number;
    year: number;
    purchases: number;
    sales: number;
    adjustments: number;
  }[];
}

// ─── Operations & Audit Log Types ────────────────────────────────────

export type OperationType = 'all' | 'purchase' | 'sale' | 'conversion' | 'adjustment' | 'system';
export type OperationAction = 'created' | 'updated' | 'deleted';
export type OperationStatus = 'active' | 'updated' | 'deleted';

export interface OperationLogEntry {
  id: string;
  op_type: 'purchase' | 'sale' | 'conversion' | 'adjustment' | 'system';
  record_id: number;
  action: OperationAction;
  item_name: string;
  unit_label: string;
  quantity: number;
  rate: number;
  total_amount: number;
  party: string;
  details: string;
  op_date: string;
  created_at: string;
  updated_at: string | null;
  deleted_at: string | null;
  op_timestamp: string;
}

export interface OperationsSummary {
  totalCount: number;
  purchaseCount: number;
  purchaseTotalAmount: number;
  saleCount: number;
  saleTotalAmount: number;
  conversionCount: number;
  conversionCases: number;
  adjustmentCount: number;
  deletedCount: number;
}

export type LogTimeFilter = 'all' | 'today' | 'yesterday' | 'week' | 'month';

export interface OperationLogFilter {
  type: OperationType;
  timeFilter: LogTimeFilter;
  searchText: string;
  showDeletedOnly?: boolean;
}

