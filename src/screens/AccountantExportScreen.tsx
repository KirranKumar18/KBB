import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { useAppAlert } from '../components/AppAlert';
import DateFieldPicker from '../components/DateFieldPicker';
import { getAccountantTransactions, type AccountantTransaction } from '../database/queries/accountantQueries';
import { exportAccountantWorkbook } from '../services/accountantExport';
import { useAppStore } from '../store/useAppStore';
import { useTheme } from '../theme/ThemeContext';
import { layout } from '../theme/layout';
import { formatDate, getStartOfCurrentMonth, getToday } from '../utils/dateHelpers';
import { formatCurrency } from '../utils/formatCurrency';

export default function AccountantExportScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const showAlert = useAppAlert();
  const refreshKey = useAppStore(state => state.refreshKey);
  const [from, setFrom] = useState(getStartOfCurrentMonth);
  const [through, setThrough] = useState(getToday);
  const [picker, setPicker] = useState<'from' | 'through' | null>(null);
  const [snapshot, setSnapshot] = useState<{ key: string; rows: AccountantTransaction[] | null }>();
  const [exporting, setExporting] = useState(false);
  const key = `${from}/${through}/${refreshKey}`;
  const validRange = from <= through;
  const rows = snapshot?.key === key ? snapshot.rows : undefined;

  useEffect(() => {
    if (!validRange) return;
    let active = true;
    getAccountantTransactions(db, from, through).then(
      data => { if (active) setSnapshot({ key, rows: data }); },
      error => { if (active) { console.error('Failed to load accountant export', error); setSnapshot({ key, rows: null }); } },
    );
    return () => { active = false; };
  }, [db, from, through, key, validRange]);

  async function exportFile() {
    if (!rows?.length || exporting) return;
    setExporting(true);
    try {
      await exportAccountantWorkbook(rows, from, through);
    } catch (error) {
      console.error('Could not export accountant workbook', error);
      showAlert('Export failed', 'The workbook could not be saved. Try again.');
    } finally {
      setExporting(false);
    }
  }

  const disabled = !rows?.length || exporting;
  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={{ color: colors.textSecondary, lineHeight: 21 }}>Choose a date range for sales, purchases and adjustments. The workbook excludes GST calculations.</Text>
        <View style={styles.dates}>
          {(['from', 'through'] as const).map(field => (
            <Pressable key={field} accessibilityRole="button" style={[styles.date, { borderColor: colors.border }]} onPress={() => setPicker(field)}>
              <Text style={{ color: colors.textSecondary }}>{field === 'from' ? 'From' : 'Through'}</Text>
              <Text style={[styles.label, { color: colors.text }]}>{formatDate(field === 'from' ? from : through)}</Text>
            </Pressable>
          ))}
        </View>
        {picker && <DateFieldPicker key={picker} value={picker === 'from' ? from : through} onChange={picker === 'from' ? setFrom : setThrough} onClose={() => setPicker(null)} />}
        {!validRange && <Text style={{ color: colors.error }}>The end date must be on or after the start date.</Text>}
        {validRange && rows === undefined && <Text style={{ color: colors.textSecondary }}>Loading transactions…</Text>}
        {validRange && rows === null && <Text style={{ color: colors.error }}>Could not load transactions. Reopen the screen to retry.</Text>}
        {validRange && rows?.length === 0 && <Text style={{ color: colors.textSecondary }}>No transactions in this date range.</Text>}
        {validRange && rows && rows.length > 0 && (
          <View style={[styles.summary, { backgroundColor: colors.background }]}>
            {(['Sale', 'Purchase', 'Adjustment'] as const).map(kind => {
              const entries = rows.filter(row => row.kind === kind);
              const total = entries.reduce((sum, row) => sum + Math.round(Number((row.quantity * (row.rate ?? 0)).toFixed(2)) * 100), 0);
              return (
                <Text key={kind} style={{ color: colors.text }}>
                  {kind}s: {entries.length}{kind === 'Adjustment' ? '' : ` · ${formatCurrency(total / 100)}`}
                </Text>
              );
            })}
          </View>
        )}
        <Pressable accessibilityRole="button" accessibilityState={{ disabled, busy: exporting }} disabled={disabled} onPress={exportFile}
          android_ripple={{ color: 'rgba(255,255,255,0.18)' }} style={[styles.button, { backgroundColor: colors.primary, opacity: disabled ? 0.45 : 1 }]}>
          <Text style={[styles.label, { color: '#FFF', textAlign: 'center' }]}>{exporting ? 'Preparing workbook…' : 'Export Excel workbook'}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: layout.contentWidth, alignSelf: 'center', padding: layout.gutter, paddingBottom: layout.sectionGap },
  card: { borderWidth: 1, borderRadius: layout.cardRadius, padding: layout.gutter, gap: layout.gap },
  dates: { flexDirection: 'row', flexWrap: 'wrap', gap: layout.gap },
  date: { flexGrow: 1, flexBasis: 125, minHeight: layout.touchTarget, borderWidth: 1, borderRadius: layout.controlRadius, padding: layout.gap, gap: 4 },
  label: { fontSize: 15, fontWeight: '700' },
  summary: { gap: 8, padding: layout.gap, borderRadius: layout.controlRadius },
  button: { minHeight: layout.touchTarget, padding: layout.gap, borderRadius: layout.controlRadius, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
