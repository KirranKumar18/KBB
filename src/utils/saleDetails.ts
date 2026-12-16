export function readSaleDetails(notes: string) {
  let billNo = '';
  let vehicleNo = '';
  const remaining = notes.split('\n').filter(line => {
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
  return { billNo, vehicleNo, notes: remaining.join('\n').trim() };
}

// Keep dispatch details in the existing notes field so exports and cloud sync retain them.
export function writeSaleDetails(notes: string, billNo: string, vehicleNo: string) {
  return [
    billNo.trim() ? `Bill no: ${billNo.trim()}` : '',
    vehicleNo.trim() ? `Vehicle no: ${vehicleNo.trim()}` : '',
    notes.trim(),
  ].filter(Boolean).join('\n');
}
