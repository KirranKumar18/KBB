export type SaleCharges = { subtotal: number; gstPercent: number; gstAmount: number; transportCost: number };
export const moneyRound = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

export function saleTotal(subtotal: number, gstPercent: number, transportCost: number) {
  const base = moneyRound(subtotal);
  const gstAmount = moneyRound(base * gstPercent / 100);
  return { subtotal: base, gstPercent, gstAmount, transportCost: moneyRound(transportCost), total: moneyRound(base + gstAmount + transportCost) };
}

// Allocate invoice charges in paise so a multi-size sale adds transport exactly once.
export function allocateSaleCharges(amounts: number[], gstPercent: number, transportCost: number): SaleCharges[] {
  const bases = amounts.map(moneyRound);
  const subtotal = moneyRound(bases.reduce((sum, value) => sum + value, 0));
  const invoice = saleTotal(subtotal, gstPercent, transportCost);
  let gstRemaining = Math.round(invoice.gstAmount * 100);
  let transportRemaining = Math.round(invoice.transportCost * 100);
  return bases.map((base, index) => {
    const last = index === bases.length - 1;
    const gst = last ? gstRemaining : Math.min(gstRemaining, Math.round(invoice.gstAmount * 100 * base / subtotal));
    const transport = last ? transportRemaining : Math.min(transportRemaining, Math.round(invoice.transportCost * 100 * base / subtotal));
    gstRemaining -= gst;
    transportRemaining -= transport;
    return { subtotal: base, gstPercent, gstAmount: gst / 100, transportCost: transport / 100 };
  });
}
