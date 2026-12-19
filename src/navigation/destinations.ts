export const destinations = [
  { name: 'Dashboard', label: 'Home', icon: 'home-outline' },
  { name: 'ProductionPlan', label: 'Planning', icon: 'calendar-month-outline' },
  { name: 'SalesList', label: 'Sales', icon: 'receipt-text-outline' },
  { name: 'Features', label: 'More', icon: 'dots-horizontal' },
] as const;

export const isDestination = (name: string) => destinations.some(item => item.name === name);
