import type { SaleCharges } from './saleCharges';

export function readSaleDetails(notes: string): { billNo: string; vehicleNo: string; charges: SaleCharges | null; notes: string } {
  let billNo = '';
  let vehicleNo = '';
  let charges: SaleCharges | null = null;
  const remaining = notes.split('\n').filter(line => {
    if (line.startsWith('Sale charges: ')) {
      try {
        const value = JSON.parse(line.slice(14));
        if (['subtotal', 'gstPercent', 'gstAmount', 'transportCost'].every(key => typeof value[key] === 'number' && Number.isFinite(value[key]) && value[key] >= 0)) {
          charges = value;
          return false;
        }
      } catch { /* Preserve unrecognized historical notes. */ }
    }
    if (line.startsWith('Bill no: ')) {
      billNo = line.slice(9);
      return false;
    }
    if (line.startsWith('Vehicle no: ')) {
      vehicleNo = line.slice(12);
      return false;
    }
    return true;
  });
  return { billNo, vehicleNo, charges, notes: remaining.join('\n').trim() };
}

// Keep dispatch details in the existing notes field so exports and cloud sync retain them.
export function writeSaleDetails(notes: string, billNo: string, vehicleNo: string, charges?: SaleCharges) {
  return [
    billNo.trim() ? `Bill no: ${billNo.trim()}` : '',
    vehicleNo.trim() ? `Vehicle no: ${vehicleNo.trim()}` : '',
    charges ? `Sale charges: ${JSON.stringify(charges)}` : '',
    notes.trim(),
  ].filter(Boolean).join('\n');
}
