import React from 'react';
import { formatCurrency, formatNumber } from '../utils/formatCurrency';
import { formatDate } from '../utils/dateHelpers';
import type { TransactionFormLayoutProps } from './TransactionFormLayout.types';

const money = (value: number) => Number.isFinite(value) && value >= 0 ? formatCurrency(value) : '—';
const count = (value: number) => Number.isFinite(value) && value >= 0 ? formatNumber(value) : '—';

export default function TransactionFormLayout({ children, bill }: TransactionFormLayoutProps) {
  const purchase = bill.kind === 'purchase';
  return <div className="kb-transaction-layout">
    <div className="kb-transaction-form">{children}</div>
    <aside className="kb-bill-column" aria-label={`${purchase ? 'Purchase' : 'Sale'} bill preview`}>
      <div className="kb-bill-caption"><h2>Bill preview</h2><span>Draft · Not saved</span></div>
      <div className="kb-receipt">
        <svg className="kb-receipt-paper" viewBox="0 0 400 600" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <path d="M331 18H52C33 18 18 33 18 52V578L37 563L56 578L75 563L94 578L113 563L132 578L151 563L170 578L189 563L208 578L227 563L246 578L265 563L284 578L303 563L322 578L341 563V61C341 38 348 18 365 18" />
          <path d="M331 18H365C384 18 394 35 394 56V100H341" />
        </svg>
        <div className="kb-receipt-content">
          <header className="kb-receipt-heading"><strong>KB Beverages</strong><span>{purchase ? 'Purchase' : 'Sale'} bill</span></header>
          <dl className="kb-bill-details">
            <div><dt>Date</dt><dd>{formatDate(bill.date)}</dd></div>
            {!!bill.billNo?.trim() && <div><dt>Bill no.</dt><dd>{bill.billNo.trim()}</dd></div>}
            <div><dt>{purchase ? 'Supplier' : 'Customer'}</dt><dd>{bill.party.trim() || 'Not added'}</dd></div>
            {!!bill.vehicleNo?.trim() && <div><dt>Vehicle</dt><dd>{bill.vehicleNo.trim()}</dd></div>}
          </dl>
          <div className="kb-bill-items">
            {!bill.lines.length && <p className="kb-bill-empty">Select an item to see the bill details.</p>}
            {bill.lines.map((line, index) => <div className="kb-bill-item" key={`${line.name}-${index}`}>
              <strong>{line.name}</strong>
              <div className="kb-bill-line"><span>{count(line.quantity)} {line.unit} × {money(line.rate)}</span><strong>{money(line.amount)}</strong></div>
              {!!line.detail && <small>{line.detail}</small>}
            </div>)}
          </div>
          {bill.charges && <dl className="kb-bill-details"><div><dt>Bottle subtotal</dt><dd>{money(bill.charges.subtotal)}</dd></div><div><dt>GST ({bill.charges.gstPercent}%)</dt><dd>{money(bill.charges.gstAmount)}</dd></div><div><dt>Transport</dt><dd>{money(bill.charges.transportCost)}</dd></div></dl>}
          <div className="kb-bill-total"><span>Total</span><strong aria-live="polite" aria-atomic="true">{money(bill.total)}</strong></div>
          {!!bill.notes?.trim() && <div className="kb-bill-note"><span>Notes</span><p>{bill.notes.trim()}</p></div>}
          <footer className="kb-bill-footer">Preview updates as you fill in the form.</footer>
        </div>
      </div>
    </aside>
  </div>;
}
