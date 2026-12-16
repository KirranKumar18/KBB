import type { MaterialCommunityIcons } from '@expo/vector-icons';

export type FeatureName =
  'StaffAccess' | 'ImportInventory' | 'AddSale' | 'AddPurchase' | 'AddCase' | 'StockAdjustment' | 'Products' | 'Materials' | 'InventoryPlanning' | 'ProductionPlan' | 'SalesList' | 'PurchaseList' | 'Cases' | 'Collections' | 'OperationsLog' | 'SalesTrend' | 'Reports' | 'AccountantExport' | 'ManagePreformTypes' | 'ManageStorage' | 'Settings';

type Feature = {
  name: FeatureName;
  title: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  boss?: boolean;
};

export const groups: { title: string; items: Feature[] }[] = [
  { title: 'Daily work', items: [
    { name: 'AddSale', title: 'Add sale', icon: 'cart-plus' },
    { name: 'AddPurchase', title: 'Add purchase', icon: 'package-down', boss: true },
    { name: 'AddCase', title: 'Convert to cases', icon: 'swap-horizontal' },
    { name: 'StockAdjustment', title: 'Adjust stock', icon: 'tune-variant' },
  ] },
  { title: 'Inventory', items: [
    { name: 'Products', title: 'Finished bottles', icon: 'bottle-soda-outline' },
    { name: 'Materials', title: 'Raw materials', icon: 'package-variant' },
    { name: 'InventoryPlanning', title: 'Reorder watchlist', icon: 'clipboard-list-outline' },
    { name: 'ProductionPlan', title: 'Production planner', icon: 'calculator-variant-outline' },
  ] },
  { title: 'Records', items: [
    { name: 'SalesList', title: 'Sales', icon: 'receipt-text-outline' },
    { name: 'PurchaseList', title: 'Purchases', icon: 'truck-outline', boss: true },
    { name: 'Cases', title: 'Conversion history', icon: 'history' },
    { name: 'Collections', title: 'Collections', icon: 'cash-multiple', boss: true },
    { name: 'OperationsLog', title: 'Operations log', icon: 'clipboard-text-clock-outline', boss: true },
  ] },
  { title: 'Reports', items: [
    { name: 'SalesTrend', title: 'Sales by product', icon: 'chart-line' },
    { name: 'Reports', title: 'Monthly reports', icon: 'file-chart-outline' },
    { name: 'AccountantExport', title: 'Accountant export', icon: 'file-excel-outline', boss: true },
  ] },
  { title: 'Manage', items: [
    { name: 'StaffAccess', title: 'Staff access', icon: 'account-check-outline', boss: true },
    { name: 'ImportInventory', title: 'Import device inventory', icon: 'database-import-outline', boss: true },
    { name: 'ManagePreformTypes', title: 'Raw material list', icon: 'shape-outline', boss: true },
    { name: 'ManageStorage', title: 'Storage and backup', icon: 'database-outline', boss: true },
    { name: 'Settings', title: 'Settings', icon: 'cog-outline' },
  ] },
];

export const availableGroups = (boss: boolean) => groups.map(group => ({
  ...group, items: group.items.filter(item => boss || !item.boss),
}));
