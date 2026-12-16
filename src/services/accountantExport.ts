import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as XLSX from 'xlsx';
import type { AccountantTransaction } from '../database/queries/accountantQueries';
import { downloadBlob } from '../utils/downloadBlob';

export async function exportAccountantWorkbook(rows: AccountantTransaction[], from: string, through: string) {
  const mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const fileName = `KB_Beverages_Accountant_${from}_to_${through}.xlsx`;
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([
    ['Accountant handoff'],
    ['From', from],
    ['Through', through],
    ['Currency', 'INR'],
    ['Source', 'Recorded sales, purchases, and stock adjustments on this device.'],
    ['Tax', 'GST rates, tax amounts, invoice numbers and payment status are not captured in this export.'],
  ]), 'Read me');
  for (const [kind, name] of [['Sale', 'Sales'], ['Purchase', 'Purchases'], ['Adjustment', 'Stock adjustments']] as const) {
    const data = rows.filter(row => row.kind === kind).map(row => [
      row.date, row.id, row.item, row.unit, row.quantity, row.rate,
      row.rate === null ? null : Number((row.quantity * row.rate).toFixed(2)), row.party, row.notes,
    ]);
    const sheet = XLSX.utils.aoa_to_sheet([
      ['Date', 'App record ID', 'Item', 'Unit', 'Quantity', 'Rate (INR)', 'Recorded line value (INR)', 'Customer / supplier', 'Notes / reason'],
      ...data,
    ]);
    sheet['!cols'] = [14, 16, 27, 10, 14, 15, 24, 24, 45].map(wch => ({ wch }));
    XLSX.utils.book_append_sheet(book, sheet, name);
  }

  if (Platform.OS === 'web') {
    const contents: ArrayBuffer = XLSX.write(book, { bookType: 'xlsx', type: 'array' });
    downloadBlob(new Blob([contents], { type: mimeType }), fileName);
    return;
  }
  if (!FileSystem.cacheDirectory || !await Sharing.isAvailableAsync()) throw new Error('File sharing is unavailable on this device.');
  const path = FileSystem.cacheDirectory + fileName;
  await FileSystem.writeAsStringAsync(path, XLSX.write(book, { bookType: 'xlsx', type: 'base64' }), {
    encoding: FileSystem.EncodingType.Base64,
  });
  await Sharing.shareAsync(path, { mimeType, UTI: 'com.microsoft.excel.xlsx', dialogTitle: 'Share accountant workbook' });
}
