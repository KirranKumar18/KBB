import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSQLiteContext } from 'expo-sqlite';
import { useTheme } from '../theme/ThemeContext';
import { useAppStore } from '../store/useAppStore';
import { useAuthStore } from '../store/useAuthStore';
import { getMonthlyReports } from '../database/queries/reportQueries';
import { generateMonthlyReport, downloadReport } from '../services/reportGenerator';
import { getMonthName, getCurrentMonthYear, getPreviousMonthYear } from '../utils/dateHelpers';
import { formatNumber } from '../utils/formatCurrency';
import { AppHeader } from '../components';

interface MonthlyLedgerRow {
  month: number;
  year: number;
  closingStock: number;
  hasReport: boolean;
  filePath?: string;
}

export default function ReportsScreen({ navigation }: any) {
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
      const dbReports = await getMonthlyReports(db);

      // Query monthly in/out totals from purchases and sales
      const inData = await db.getAllAsync<{ month: number; year: number; total_in: number }>(`
        SELECT 
          CAST(strftime('%m', date) AS INTEGER) as month,
          CAST(strftime('%Y', date) AS INTEGER) as year,
          COALESCE(SUM(quantity), 0) as total_in
        FROM purchases
        WHERE deleted_at IS NULL
        GROUP BY year, month
      `);

      const outData = await db.getAllAsync<{ month: number; year: number; total_out: number }>(`
        SELECT 
          CAST(strftime('%m', date) AS INTEGER) as month,
          CAST(strftime('%Y', date) AS INTEGER) as year,
          COALESCE(SUM(quantity), 0) as total_out
        FROM sales
        WHERE deleted_at IS NULL
        GROUP BY year, month
      `);

      const monthMap = new Map<string, { month: number; year: number; totalIn: number; totalOut: number }>();
      
      // Seed with past 6 months
      let cur = getCurrentMonthYear();
      for (let i = 0; i < 6; i++) {
        const key = `${cur.year}-${String(cur.month).padStart(2, '0')}`;
        monthMap.set(key, { month: cur.month, year: cur.year, totalIn: 0, totalOut: 0 });
        cur = getPreviousMonthYear(cur.month, cur.year);
      }

      inData.forEach(item => {
        const key = `${item.year}-${String(item.month).padStart(2, '0')}`;
        const existing = monthMap.get(key) || { month: item.month, year: item.year, totalIn: 0, totalOut: 0 };
        existing.totalIn = item.total_in;
        monthMap.set(key, existing);
      });

      outData.forEach(item => {
        const key = `${item.year}-${String(item.month).padStart(2, '0')}`;
        const existing = monthMap.get(key) || { month: item.month, year: item.year, totalIn: 0, totalOut: 0 };
        existing.totalOut = item.total_out;
        monthMap.set(key, existing);
      });

      const sortedKeys = Array.from(monthMap.keys()).sort().reverse();
      const reportMap = new Map<string, string>();
      dbReports.forEach(r => {
        reportMap.set(`${r.year}-${String(r.month).padStart(2, '0')}`, r.file_path);
      });

      let runningStock = 0;
      const rows: MonthlyLedgerRow[] = sortedKeys.map(k => {
        const data = monthMap.get(k)!;
        const filePath = reportMap.get(k);
        const net = data.totalIn - data.totalOut;
        runningStock += net;
        return {
          month: data.month,
          year: data.year,
          closingStock: Math.max(0, runningStock),
          hasReport: !!filePath,
          filePath,
        };
      });

      setLedgerRows(rows);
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
      if (!path) {
        path = await generateMonthlyReport(db, row.month, row.year);
        await loadData();
      }
      const fileName = `PreformTracker_${getMonthName(row.month)}_${row.year}.xlsx`;
      await downloadReport(path, fileName);
    } catch (err: any) {
      console.error('Download report error:', err);
      Alert.alert('Error', 'Failed to download report: ' + (err?.message || 'Unknown error'));
    } finally {
      setDownloadingKey(null);
    }
  };

  const displayedRows = ledgerRows.slice(0, visibleCount);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AppHeader title="PREFORM STOCK" onProfilePress={() => navigation.navigate('Settings')} />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Screen Title */}
        <View style={styles.titleSection}>
          <Text style={[styles.pageTitle, { color: colors.text }]}>Reports</Text>
          <Text style={[styles.pageSubtitle, { color: colors.textSecondary }]}>
            Download monthly Excel ledger reports
          </Text>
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
                    Closing Stock: {formatNumber(row.closingStock)}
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
                LOAD EARLIER MONTHS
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
    fontSize: 24,
    fontWeight: '700',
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
    borderRadius: 8,
    overflow: 'hidden',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  monthCol: {
    flex: 1,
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
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 6,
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
