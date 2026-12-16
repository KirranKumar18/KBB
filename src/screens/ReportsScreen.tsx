import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSQLiteContext } from 'expo-sqlite';
import { useAppAlert } from '../components/AppAlert';
import { useTheme } from '../theme/ThemeContext';
import { useAppStore } from '../store/useAppStore';
import { useAuthStore } from '../store/useAuthStore';
import { getMonthlyReports, getMonthlyStockMovements } from '../database/queries/reportQueries';
import { generateMonthlyReport, downloadReport } from '../services/reportGenerator';
import { getMonthName, getCurrentMonthYear, getPreviousMonthYear } from '../utils/dateHelpers';
import { AppHeader } from '../components';

interface MonthlyLedgerRow {
  month: number;
  year: number;
  closingStock: string;
  filePath?: string;
}

export default function ReportsScreen({ navigation }: any) {
  const showAlert = useAppAlert();
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { refreshKey } = useAppStore();
  const { isBoss } = useAuthStore();
  const canDownloadReport = isBoss();

  const [ledgerRows, setLedgerRows] = useState<MonthlyLedgerRow[]>([]);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(6);

  const loadData = useCallback(async () => {
    try {
      const [dbReports, movements] = await Promise.all([
        getMonthlyReports(db),
        getMonthlyStockMovements(db),
      ]);
      const monthKey = (year: number, month: number) => `${year}-${String(month).padStart(2, '0')}`;
      const movementsByMonth = new Map<string, typeof movements>();
      for (const movement of movements) {
        const month = movementsByMonth.get(movement.monthKey) ?? [];
        month.push(movement);
        movementsByMonth.set(movement.monthKey, month);
      }

      const reportPaths = new Map<string, string>();
      for (const report of dbReports) {
        const key = monthKey(report.year, report.month);
        if (!reportPaths.has(key)) reportPaths.set(key, report.file_path);
      }

      const months = new Set([...movementsByMonth.keys(), ...reportPaths.keys()]);
      let current = getCurrentMonthYear();
      for (let i = 0; i < 6; i++) {
        months.add(monthKey(current.year, current.month));
        current = getPreviousMonthYear(current.month, current.year);
      }

      const balances = new Map<string, number>();
      const rows = [...months].sort().map((key): MonthlyLedgerRow => {
        for (const { unit, quantity } of movementsByMonth.get(key) ?? []) {
          balances.set(unit, (balances.get(unit) ?? 0) + quantity);
        }
        const closingStock = [...balances].map(([unit, quantity]) =>
          `${quantity.toLocaleString('en-IN', { maximumFractionDigits: 3 })} ${unit}`
        ).join(' · ');
        const [year, month] = key.split('-').map(Number);
        return { year, month, closingStock, filePath: reportPaths.get(key) };
      });

      setLedgerRows(rows.reverse());
    } catch (err) {
      console.error('Reports load data error:', err);
    }
  }, [db]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshKey]);

  const handleDownload = async (row: MonthlyLedgerRow) => {
    const key = `${row.year}-${row.month}`;
    setDownloadingKey(key);
    try {
      let path = row.filePath;
      if (!path || Platform.OS === 'web') {
        path = await generateMonthlyReport(db, row.month, row.year);
        await loadData();
      }
      const fileName = `KB_Beverages_${getMonthName(row.month)}_${row.year}.xlsx`;
      await downloadReport(path, fileName);
    } catch (err: any) {
      console.error('Download report error:', err);
      showAlert('Error', 'Failed to download report: ' + (err?.message || 'Unknown error'));
    } finally {
      setDownloadingKey(null);
    }
  };

  const displayedRows = ledgerRows.slice(0, visibleCount);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Screen Title */}
        <View style={styles.titleSection}>
          <Text style={[styles.pageTitle, { color: colors.text }]}>Closing stock</Text>
          <Text style={[styles.pageSubtitle, { color: colors.textSecondary }]}>
            {canDownloadReport ? 'View closing stock and download monthly Excel reports' : 'View closing stock by month. Excel downloads are available in Boss Mode.'}
          </Text>
          {canDownloadReport && (
            <TouchableOpacity accessibilityRole="button" style={[styles.downloadBtn, { alignSelf: 'flex-start', marginTop: 12, backgroundColor: colors.primary }]} onPress={() => navigation.navigate('AccountantExport')}>
              <MaterialCommunityIcons name="file-excel-outline" color="#FFF" size={18} />
              <Text style={{ color: '#FFF', fontWeight: '700' }}>Accountant export</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Monthly Reports List */}
        <View style={[styles.tableContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {displayedRows.map((row) => {
            const key = `${row.year}-${row.month}`;
            const isDownloading = downloadingKey === key;

            return (
              <View
                key={key}
                style={[styles.tableRow, { borderBottomColor: colors.borderLight }]}
              >
                <View style={styles.monthCol}>
                  <Text style={[styles.rowMonthText, { color: colors.text }]}>
                    {getMonthName(row.month)} {row.year}
                  </Text>
                  <Text style={[styles.stockInfoText, { color: colors.textSecondary }]}>
                    Closing Stock: {row.closingStock || '0'}
                  </Text>
                </View>

                {canDownloadReport && (
                  <TouchableOpacity
                    style={[
                      styles.downloadBtn,
                      { backgroundColor: colors.primary, opacity: isDownloading ? 0.7 : 1 },
                    ]}
                    onPress={() => handleDownload(row)}
                    disabled={isDownloading}
                    activeOpacity={0.8}
                  >
                    {isDownloading ? (
                      <ActivityIndicator color="#FFFFFF" size="small" />
                    ) : (
                      <>
                        <MaterialCommunityIcons name="download" size={16} color="#FFFFFF" />
                        <Text style={styles.downloadBtnText}>Download</Text>
                      </>
                    )}
                  </TouchableOpacity>
                )}
              </View>
            );
          })}
        </View>

        {/* Load Earlier Records Button */}
        {visibleCount < ledgerRows.length && (
          <View style={styles.loadMoreContainer}>
            <TouchableOpacity
              style={styles.loadMoreBtn}
              onPress={() => setVisibleCount((c) => c + 6)}
              activeOpacity={0.7}
            >
              <Text style={[styles.loadMoreText, { color: colors.primary }]}>
                Show earlier months
              </Text>
              <MaterialCommunityIcons name="chevron-down" size={18} color={colors.primary} />
            </TouchableOpacity>
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  titleSection: {
    marginBottom: 20,
  },
  pageTitle: {
    fontSize: 21,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: -0.3,
  },
  pageSubtitle: {
    fontSize: 13,
    fontWeight: '500',
    marginTop: 2,
  },
  // Table Styling
  tableContainer: {
    borderWidth: 1,
    borderRadius: 14,
    overflow: 'hidden',
  },
  tableRow: {
    flexWrap: 'wrap', gap: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  monthCol: {
    flexGrow: 1, flexBasis: 138,
  },
  rowMonthText: {
    fontSize: 15,
    fontWeight: '700',
  },
  stockInfoText: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 3,
  },
  downloadBtn: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    gap: 6,
  },
  downloadBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  loadMoreContainer: {
    alignItems: 'center',
    marginTop: 18,
  },
  loadMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  loadMoreText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
