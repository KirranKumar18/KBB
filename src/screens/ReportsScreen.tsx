import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Platform, ActivityIndicator,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSQLiteContext } from 'expo-sqlite';
import { useTheme } from '../theme/ThemeContext';
import { useAppStore } from '../store/useAppStore';
import { useAuthStore } from '../store/useAuthStore';
import { getMonthlyReports } from '../database/queries/reportQueries';
import { generateMonthlyReport, shareReport } from '../services/reportGenerator';
import { MonthlyReport } from '../types';
import { getMonthName, getCurrentMonthYear, getPreviousMonthYear } from '../utils/dateHelpers';
import { formatNumber } from '../utils/formatCurrency';
import { AppHeader } from '../components';

interface MonthlyLedgerRow {
  month: number;
  year: number;
  totalIn: number;
  totalOut: number;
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
  const [reports, setReports] = useState<MonthlyReport[]>([]);
  const [generating, setGenerating] = useState(false);
  const [visibleCount, setVisibleCount] = useState(6);
  const [selectedMonth, setSelectedMonth] = useState(0);
  const [selectedYear, setSelectedYear] = useState(0);

  useEffect(() => {
    const { month, year } = getPreviousMonthYear(getCurrentMonthYear().month, getCurrentMonthYear().year);
    setSelectedMonth(month);
    setSelectedYear(year);
  }, []);

  const loadData = useCallback(async () => {
    try {
      const dbReports = await getMonthlyReports(db);
      setReports(dbReports);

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
          totalIn: data.totalIn,
          totalOut: data.totalOut,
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

  const handleGenerate = async (m: number, y: number) => {
    setGenerating(true);
    try {
      const filePath = await generateMonthlyReport(db, m, y);
      await loadData();
      Alert.alert(
        'Report Ready',
        `Excel ledger for ${getMonthName(m)} ${y} is generated.`,
        [
          { text: 'Share / Export', onPress: () => shareReport(filePath) },
          { text: 'Done', style: 'cancel' },
        ]
      );
    } catch (err) {
      console.error('Generate report error:', err);
      Alert.alert('Error', 'Failed to generate monthly report.');
    } finally {
      setGenerating(false);
    }
  };

  const handleRowShare = async (row: MonthlyLedgerRow) => {
    if (row.filePath) {
      await shareReport(row.filePath);
    } else {
      await handleGenerate(row.month, row.year);
    }
  };

  const monthOptions: { month: number; year: number; label: string }[] = [];
  let mCursor = getCurrentMonthYear().month;
  let yCursor = getCurrentMonthYear().year;
  for (let i = 0; i < 8; i++) {
    monthOptions.push({
      month: mCursor,
      year: yCursor,
      label: `${getMonthName(mCursor)} ${yCursor}`,
    });
    const prev = getPreviousMonthYear(mCursor, yCursor);
    mCursor = prev.month;
    yCursor = prev.year;
  }

  const displayedRows = ledgerRows.slice(0, visibleCount);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AppHeader title="PREFORM STOCK" onProfilePress={() => navigation.navigate('Settings')} />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Screen Title & Subtitle */}
        <View style={styles.titleSection}>
          <Text style={[styles.pageTitle, { color: colors.text }]}>Reports</Text>
          <Text style={[styles.pageSubtitle, { color: colors.textSecondary }]}>
            Monthly ledger overview
          </Text>
        </View>

        {/* Generate Card (Boss only) */}
        {canDownloadReport && (
          <View style={[styles.generateCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.generateHeader}>
              <Text style={[styles.generateTitle, { color: colors.textSecondary }]}>
                GENERATE MONTHLY LEDGER
              </Text>
              <MaterialCommunityIcons name="file-excel-box" size={20} color={colors.primary} />
            </View>
            <Text style={[styles.generateDesc, { color: colors.textTertiary }]}>
              Exports an Excel workbook with opening stock, purchases, sales, and closing balance.
            </Text>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.monthScroll}>
              {monthOptions.map((opt) => {
                const isSelected = selectedMonth === opt.month && selectedYear === opt.year;
                return (
                  <TouchableOpacity
                    key={`${opt.month}-${opt.year}`}
                    style={[
                      styles.monthChip,
                      {
                        backgroundColor: isSelected ? colors.primary : colors.surfaceElevated,
                        borderColor: isSelected ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => {
                      setSelectedMonth(opt.month);
                      setSelectedYear(opt.year);
                    }}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.monthChipText,
                        { color: isSelected ? '#FFFFFF' : colors.text },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <TouchableOpacity
              style={[styles.generateBtn, { backgroundColor: colors.primary, opacity: generating ? 0.7 : 1 }]}
              onPress={() => handleGenerate(selectedMonth, selectedYear)}
              disabled={generating}
              activeOpacity={0.85}
            >
              {generating ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <MaterialCommunityIcons name="file-download-outline" size={18} color="#FFFFFF" />
              )}
              <Text style={styles.generateBtnText}>
                {generating ? 'GENERATING...' : `GENERATE ${getMonthName(selectedMonth).toUpperCase()} REPORT`}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Monthly Ledger Table (Stitch Grid) */}
        <View style={[styles.tableContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {/* Table Header Row */}
          <View style={[styles.tableHeaderRow, { borderBottomColor: colors.borderLight }]}>
            <Text style={[styles.colHeader, styles.colMonth, { color: colors.textSecondary }]}>MONTH</Text>
            <Text style={[styles.colHeader, styles.colData, { color: colors.textSecondary }]}>IN</Text>
            <Text style={[styles.colHeader, styles.colData, { color: colors.textSecondary }]}>OUT</Text>
            <Text style={[styles.colHeader, styles.colData, { color: colors.textSecondary }]}>STOCK</Text>
            {canDownloadReport && <View style={styles.colAction} />}
          </View>

          {/* Table Data Rows */}
          {displayedRows.map((row) => (
            <View
              key={`${row.year}-${row.month}`}
              style={[styles.tableRow, { borderBottomColor: colors.borderLight }]}
            >
              <View style={styles.colMonth}>
                <Text style={[styles.rowMonthText, { color: colors.text }]}>
                  {getMonthName(row.month)}
                </Text>
                <Text style={[styles.rowYearText, { color: colors.textTertiary }]}>
                  {row.year}
                </Text>
              </View>

              <Text style={[styles.colData, styles.rowDataText, { color: colors.primary }]}>
                {formatNumber(row.totalIn)}
              </Text>

              <Text style={[styles.colData, styles.rowDataText, { color: colors.textSecondary }]}>
                {formatNumber(row.totalOut)}
              </Text>

              <Text style={[styles.colData, styles.rowDataText, { color: colors.text, fontWeight: '700' }]}>
                {formatNumber(row.closingStock)}
              </Text>

              {canDownloadReport && (
                <View style={styles.colAction}>
                  <TouchableOpacity
                    style={[
                      styles.shareBtn,
                      { backgroundColor: colors.surfaceElevated },
                    ]}
                    onPress={() => handleRowShare(row)}
                    activeOpacity={0.7}
                  >
                    <MaterialCommunityIcons
                      name={row.hasReport ? 'share-variant' : 'download'}
                      size={16}
                      color={row.hasReport ? colors.primary : colors.textSecondary}
                    />
                  </TouchableOpacity>
                </View>
              )}
            </View>
          ))}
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
                LOAD EARLIER RECORDS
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
  // Generate Card
  generateCard: {
    borderWidth: 1,
    borderRadius: 4,
    padding: 16,
    marginBottom: 24,
  },
  generateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  generateTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  generateDesc: {
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 14,
  },
  monthScroll: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  monthChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 4,
    borderWidth: 1,
  },
  monthChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  generateBtn: {
    height: 46,
    borderRadius: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  generateBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  // Table Styling (Ledger Style)
  tableContainer: {
    borderWidth: 1,
    borderRadius: 4,
    overflow: 'hidden',
  },
  tableHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  colHeader: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  colMonth: {
    flex: 2.5,
  },
  colData: {
    flex: 1.8,
    textAlign: 'right',
  },
  colAction: {
    width: 36,
    alignItems: 'flex-end',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  rowMonthText: {
    fontSize: 14,
    fontWeight: '600',
  },
  rowYearText: {
    fontSize: 11,
    fontWeight: '500',
  },
  rowDataText: {
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  shareBtn: {
    width: 28,
    height: 28,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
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
