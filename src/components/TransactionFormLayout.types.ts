import type { ReactNode } from 'react';

export type BillPreview = {
  kind: 'purchase' | 'sale';
  date: string;
  party: string;
  billNo?: string;
  vehicleNo?: string;
  notes?: string;
  lines: { name: string; quantity: number; unit: string; rate: number; amount: number; detail?: string }[];
  charges?: { subtotal: number; gstPercent: number; gstAmount: number; transportCost: number };
  total: number;
};

export type TransactionFormLayoutProps = { children: ReactNode; bill: BillPreview };
