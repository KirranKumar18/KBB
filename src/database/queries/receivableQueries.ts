import type { SQLiteDatabase } from 'expo-sqlite';

export interface ReceivableInvoice {
  id: number;
  reference: string;
  customer: string;
  issuedOn: string;
  dueOn: string;
  amountPaise: number;
  outstandingPaise: number;
}

export function listReceivables(db: SQLiteDatabase) {
  return db.getAllAsync<ReceivableInvoice>(`
    SELECT i.id, i.reference, i.customer, i.issued_on AS issuedOn, i.due_on AS dueOn,
           i.amount_paise AS amountPaise, i.amount_paise - COALESCE(SUM(r.amount_paise), 0) AS outstandingPaise
    FROM receivable_invoices i LEFT JOIN receivable_receipts r ON r.invoice_id = i.id
    GROUP BY i.id
    ORDER BY (outstandingPaise > 0) DESC, i.due_on, i.id
  `);
}

export function addReceivable(
  db: SQLiteDatabase,
  invoice: Omit<ReceivableInvoice, 'id' | 'outstandingPaise'>,
) {
  return db.runAsync(`
    INSERT INTO receivable_invoices (reference, customer, issued_on, due_on, amount_paise)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (reference, issued_on) DO NOTHING
  `, [invoice.reference, invoice.customer, invoice.issuedOn, invoice.dueOn, invoice.amountPaise]);
}

export function recordReceipt(db: SQLiteDatabase, id: number, amountPaise: number, today: string) {
  return db.runAsync(`
    INSERT INTO receivable_receipts (invoice_id, received_on, amount_paise)
    SELECT i.id, ?1, ?2
    FROM receivable_invoices i
    WHERE i.id = ?3 AND i.issued_on <= ?1 AND ?2 > 0 AND ?2 <= i.amount_paise - COALESCE(
      (SELECT SUM(r.amount_paise) FROM receivable_receipts r WHERE r.invoice_id = i.id), 0
    )
  `, [today, amountPaise, id]);
}
