import { Platform, Alert } from 'react-native';
import * as XLSX from 'xlsx';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { type SQLiteDatabase } from 'expo-sqlite';
import { getAllPreformTypes } from '../database/queries/preformTypeQueries';
import { getPurchasesForMonth, getMonthlyPurchasesByType, getAvgPurchaseRate } from '../database/queries/purchaseQueries';
import { getSalesForMonth, getMonthlySalesByType, getAvgSaleRate } from '../database/queries/salesQueries';
import { getAdjustmentsForMonth, getMonthlyAdjustmentsByType } from '../database/queries/adjustmentQueries';
import { getOpeningStock } from '../database/queries/inventoryQueries';
import { addMonthlyReport } from '../database/queries/reportQueries';
import { getMonthName } from '../utils/dateHelpers';
import { MonthlyReportSummaryRow } from '../types';

/**
 * Generate a monthly Excel report and save it to the filesystem.
 * Returns the file path.
 */
export async function generateMonthlyReport(
  db: SQLiteDatabase,
  month: number,
  year: number
): Promise<string> {
  const preformTypes = await getAllPreformTypes(db);
  const purchases = await getPurchasesForMonth(db, month, year);
  const sales = await getSalesForMonth(db, month, year);
  const adjustments = await getAdjustmentsForMonth(db, month, year);

  // ── Build Summary Data ──────────────────────────────────────────
  const summaryRows: MonthlyReportSummaryRow[] = [];

  for (const type of preformTypes) {
    const opening = await getOpeningStock(db, type.id, month, year);
    const monthPurchases = await getMonthlyPurchasesByType(db, type.id, month, year);
    const monthSales = await getMonthlySalesByType(db, type.id, month, year);
    const monthAdj = await getMonthlyAdjustmentsByType(db, type.id, month, year);
    const closing = opening + monthPurchases.quantity - monthSales.quantity + monthAdj;
    const grossMargin = monthSales.revenue - monthPurchases.cost;

    summaryRows.push({
      preform_name: type.name,
      opening_stock: opening,
      total_purchased: monthPurchases.quantity,
      total_sold: monthSales.quantity,
      total_adjustments: monthAdj,
      closing_stock: closing,
      total_purchase_cost: monthPurchases.cost,
      total_sales_revenue: monthSales.revenue,
      gross_margin: grossMargin,
    });
  }

  // Totals row
  const totals: MonthlyReportSummaryRow = {
    preform_name: 'TOTAL',
    opening_stock: summaryRows.reduce((s, r) => s + r.opening_stock, 0),
    total_purchased: summaryRows.reduce((s, r) => s + r.total_purchased, 0),
    total_sold: summaryRows.reduce((s, r) => s + r.total_sold, 0),
    total_adjustments: summaryRows.reduce((s, r) => s + r.total_adjustments, 0),
    closing_stock: summaryRows.reduce((s, r) => s + r.closing_stock, 0),
    total_purchase_cost: summaryRows.reduce((s, r) => s + r.total_purchase_cost, 0),
    total_sales_revenue: summaryRows.reduce((s, r) => s + r.total_sales_revenue, 0),
    gross_margin: summaryRows.reduce((s, r) => s + r.gross_margin, 0),
  };

  // ── Create Workbook ─────────────────────────────────────────────
  const wb = XLSX.utils.book_new();

  // Summary Sheet
  const summaryHeader = [
    ['Preform Size', 'Opening Stock', 'Purchased', 'Sold', 'Adjustments', 'Closing Stock', 'Purchase Cost (₹)', 'Sales Revenue (₹)', 'Gross Margin (₹)'],
  ];
  const summaryData = [...summaryRows, totals].map(r => [
    r.preform_name,
    r.opening_stock,
    r.total_purchased,
    r.total_sold,
    r.total_adjustments,
    r.closing_stock,
    r.total_purchase_cost,
    r.total_sales_revenue,
    r.gross_margin,
  ]);
  const summarySheet = XLSX.utils.aoa_to_sheet([
    [`Monthly Report — ${getMonthName(month)} ${year}`],
    [],
    ...summaryHeader,
    ...summaryData,
  ]);
  summarySheet['!cols'] = [
    { wch: 15 }, { wch: 14 }, { wch: 12 }, { wch: 10 }, { wch: 14 },
    { wch: 14 }, { wch: 18 }, { wch: 18 }, { wch: 16 },
  ];
  XLSX.utils.book_append_sheet(wb, summarySheet, 'Summary');

  // Purchases Sheet
  const purchaseRows = purchases.map(p => ({
    'Date': p.date,
    'Preform Size': p.preform_name,
    'Quantity': p.quantity,
    'Rate (₹)': p.rate,
    'Total (₹)': p.quantity * p.rate,
    'Supplier': p.supplier || '-',
    'Notes': p.notes || '-',
  }));
  if (purchaseRows.length > 0) {
    const purchaseSheet = XLSX.utils.json_to_sheet(purchaseRows);
    purchaseSheet['!cols'] = [{ wch: 12 }, { wch: 14 }, { wch: 10 }, { wch: 12 }, { wch: 14 }, { wch: 20 }, { wch: 20 }];
    XLSX.utils.book_append_sheet(wb, purchaseSheet, 'Purchases');
  }

  // Sales Sheet
  const saleRows = sales.map(s => ({
    'Date': s.date,
    'Preform Size': s.preform_name,
    'Quantity': s.quantity,
    'Rate (₹)': s.rate,
    'Total (₹)': s.quantity * s.rate,
    'Customer': s.customer || '-',
    'Notes': s.notes || '-',
  }));
  if (saleRows.length > 0) {
    const salesSheet = XLSX.utils.json_to_sheet(saleRows);
    salesSheet['!cols'] = [{ wch: 12 }, { wch: 14 }, { wch: 10 }, { wch: 12 }, { wch: 14 }, { wch: 20 }, { wch: 20 }];
    XLSX.utils.book_append_sheet(wb, salesSheet, 'Sales');
  }

  // Adjustments Sheet
  const adjRows = adjustments.map(a => ({
    'Date': a.date,
    'Preform Size': a.preform_name,
    'Quantity Delta': a.quantity_delta,
    'Reason': a.reason,
  }));
  if (adjRows.length > 0) {
    const adjSheet = XLSX.utils.json_to_sheet(adjRows);
    adjSheet['!cols'] = [{ wch: 12 }, { wch: 14 }, { wch: 16 }, { wch: 30 }];
    XLSX.utils.book_append_sheet(wb, adjSheet, 'Adjustments');
  }

  // ── Write File ──────────────────────────────────────────────────
  const fileName = `PreformTracker_${getMonthName(month)}_${year}.xlsx`;

  if (Platform.OS === 'web') {
    const wbBinary = XLSX.write(wb, { type: 'binary', bookType: 'xlsx' });
    const buf = new ArrayBuffer(wbBinary.length);
    const view = new Uint8Array(buf);
    for (let i = 0; i < wbBinary.length; i++) view[i] = wbBinary.charCodeAt(i) & 0xFF;
    const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    await addMonthlyReport(db, month, year, fileName);
    return fileName;
  }

  const wbOut = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
  const filePath = `${FileSystem.documentDirectory}${fileName}`;

  await FileSystem.writeAsStringAsync(filePath, wbOut, {
    encoding: FileSystem.EncodingType.Base64,
  });

  // Save report metadata
  await addMonthlyReport(db, month, year, filePath);

  return filePath;
}

/**
 * Share an xlsx file via native share sheet or web download.
 */
export async function shareReport(filePath: string): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }

  const isAvailable = await Sharing.isAvailableAsync();
  if (!isAvailable) {
    throw new Error('Sharing is not available on this device.');
  }

  await Sharing.shareAsync(filePath, {
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    dialogTitle: 'Share Monthly Report',
    UTI: 'com.microsoft.excel.xlsx',
  });
}

/**
 * Download / save an xlsx report to device storage.
 */
export async function downloadReport(filePath: string, fileName?: string): Promise<void> {
  const name = fileName || filePath.split('/').pop() || 'Report.xlsx';

  if (Platform.OS === 'web') {
    return;
  }

  // On Android, use StorageAccessFramework to let user save/download directly to Downloads or chosen folder
  if (Platform.OS === 'android' && FileSystem.StorageAccessFramework) {
    try {
      const permissions = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
      if (permissions.granted) {
        const base64 = await FileSystem.readAsStringAsync(filePath, {
          encoding: FileSystem.EncodingType.Base64,
        });
        const mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        const createdUri = await FileSystem.StorageAccessFramework.createFileAsync(
          permissions.directoryUri,
          name,
          mimeType
        );
        await FileSystem.writeAsStringAsync(createdUri, base64, {
          encoding: FileSystem.EncodingType.Base64,
        });
        Alert.alert('Download Complete', `${name} has been saved to your selected folder.`);
        return;
      }
    } catch (e) {
      console.warn('StorageAccessFramework download failed, falling back to Sharing:', e);
    }
  }

  // Fallback to Sharing if StorageAccessFramework is declined or on iOS
  const isAvailable = await Sharing.isAvailableAsync();
  if (isAvailable) {
    await Sharing.shareAsync(filePath, {
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      dialogTitle: 'Download / Save Report',
      UTI: 'com.microsoft.excel.xlsx',
    });
  } else {
    Alert.alert('Download', `Report is stored at:\n${filePath}`);
  }
}

