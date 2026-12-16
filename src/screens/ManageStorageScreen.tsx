import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Platform } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useSQLiteContext } from 'expo-sqlite';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useTheme } from '../theme/ThemeContext';
import { useAppStore } from '../store/useAppStore';
import { getStorageInfo, hardDeleteRecordsBefore, getReportExistsForMonths } from '../database/queries/reportQueries';
import { StorageInfo } from '../types';
import { formatDate, getMonthName } from '../utils/dateHelpers';
import { ConfirmDialog } from '../components';

export default function ManageStorageScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { triggerRefresh } = useAppStore();

  const [storageInfo, setStorageInfo] = useState<StorageInfo | null>(null);
  const [dbSize, setDbSize] = useState('');
  const [deleteBeforeDate, setDeleteBeforeDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [reportsForRange, setReportsForRange] = useState<Set<string>>(new Set());

  const load = async () => {
    try {
      const info = await getStorageInfo(db);
      setStorageInfo(info);

      const dbPath = `${FileSystem.documentDirectory}SQLite/preformtracker.db`;
      try {
        const fileInfo = await FileSystem.getInfoAsync(dbPath);
        if (fileInfo.exists && 'size' in fileInfo) {
          const sizeMB = (fileInfo.size / (1024 * 1024)).toFixed(2);
          setDbSize(`${sizeMB} MB`);
        }
      } catch {}

      // Check which months have reports
      if (info.monthlyBreakdown.length > 0) {
        const months = info.monthlyBreakdown.map(m => ({ month: m.month, year: m.year }));
        const existing = await getReportExistsForMonths(db, months);
        setReportsForRange(existing);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => { load(); }, []);

  const handleBackup = async () => {
    try {
      const dbPath = `${FileSystem.documentDirectory}SQLite/preformtracker.db`;
      const backupPath = `${FileSystem.cacheDirectory}KB_Beverages_backup_${Date.now()}.db`;
      await FileSystem.copyAsync({ from: dbPath, to: backupPath });
      await Sharing.shareAsync(backupPath, { mimeType: 'application/octet-stream', dialogTitle: 'Backup Database' });
    } catch (err) {
      Alert.alert('Error', 'Failed to create backup.');
    }
  };

  const handleDeleteByDate = async () => {
    setDeleting(true);
    try {
      const dateStr = deleteBeforeDate.toISOString().split('T')[0];
      const result = await hardDeleteRecordsBefore(db, dateStr);
      triggerRefresh();
      setShowDeleteConfirm(false);
      Alert.alert(
        'Cleanup Complete',
        `Deleted ${result.purchases} purchases, ${result.sales} sales, and ${result.adjustments} adjustments before ${formatDate(dateStr)}. Database has been compacted.`
      );
      load();
    } catch (err) {
      Alert.alert('Error', 'Failed to delete records.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]} contentContainerStyle={styles.scrollContent}>
      {/* Device storage */}
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
        <View style={styles.cardHeader}>
          <MaterialCommunityIcons name="database" size={24} color={colors.primary} />
          <Text style={[styles.cardTitle, { color: colors.text }]}>Storage Usage</Text>
        </View>
        <View style={[styles.sizeDisplay, { backgroundColor: colors.surfaceElevated }]}>
          <Text style={[styles.sizeValue, { color: colors.primary }]}>{dbSize || 'Calculating...'}</Text>
          <Text style={[styles.sizeLabel, { color: colors.textTertiary }]}>Database size</Text>
        </View>
        {storageInfo && (
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: colors.text }]}>{storageInfo.purchaseCount}</Text>
              <Text style={[styles.statLabel, { color: colors.textTertiary }]}>Purchases</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: colors.text }]}>{storageInfo.saleCount}</Text>
              <Text style={[styles.statLabel, { color: colors.textTertiary }]}>Sales</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: colors.text }]}>{storageInfo.adjustmentCount}</Text>
              <Text style={[styles.statLabel, { color: colors.textTertiary }]}>Adjustments</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: colors.text }]}>{storageInfo.reportCount}</Text>
              <Text style={[styles.statLabel, { color: colors.textTertiary }]}>Reports</Text>
            </View>
          </View>
        )}
      </View>

      {/* Monthly Breakdown */}
      {storageInfo && storageInfo.monthlyBreakdown.length > 0 && (
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
          <Text style={[styles.cardTitle, { color: colors.text, marginBottom: 12 }]}>Records by month</Text>
          {storageInfo.monthlyBreakdown.slice(0, 12).map(m => {
            const key = `${m.year}-${String(m.month).padStart(2, '0')}`;
            const hasReport = reportsForRange.has(key);
            return (
              <View key={key} style={[styles.monthRow, { borderBottomColor: colors.borderLight }]}>
                <View style={styles.monthInfo}>
                  <Text style={[styles.monthName, { color: colors.text }]}>{getMonthName(m.month)} {m.year}</Text>
                  {hasReport && (
                    <View style={[styles.reportBadge, { backgroundColor: colors.successLight }]}>
                      <MaterialCommunityIcons name="check-circle" size={12} color={colors.success} />
                      <Text style={[styles.reportBadgeText, { color: colors.success }]}>Report generated</Text>
                    </View>
                  )}
                </View>
                <Text style={[styles.monthCount, { color: colors.textSecondary }]}>
                  {m.purchases + m.sales + m.adjustments} records
                </Text>
              </View>
            );
          })}
        </View>
      )}

      {/* Delete by Date Range */}
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Clear old records</Text>
        <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>
          Permanently delete all records before a chosen date. This frees up storage. Records with generated reports are safe to delete.
        </Text>

        <TouchableOpacity
          style={[styles.dateButton, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
          onPress={() => setShowDatePicker(true)}
        >
          <MaterialCommunityIcons name="calendar" size={20} color={colors.primary} />
          <Text style={[styles.dateText, { color: colors.text }]}>
            Delete before: {formatDate(deleteBeforeDate.toISOString().split('T')[0])}
          </Text>
        </TouchableOpacity>
        {showDatePicker && (
          <DateTimePicker
            value={deleteBeforeDate}
            mode="date"
            onChange={(_, d) => { setShowDatePicker(false); if (d) setDeleteBeforeDate(d); }}
          />
        )}

        <TouchableOpacity
          style={[styles.deleteBtn, { backgroundColor: colors.error }]}
          onPress={() => setShowDeleteConfirm(true)}
          activeOpacity={0.85}
        >
          <MaterialCommunityIcons name="delete-sweep" size={20} color="#FFF" />
          <Text style={styles.deleteBtnText}>Delete old records</Text>
        </TouchableOpacity>
      </View>

      {/* Backup Reminder */}
      <TouchableOpacity style={[styles.backupCard, { backgroundColor: colors.warningLight, borderColor: colors.warning + '40' }]} onPress={handleBackup}>
        <MaterialCommunityIcons name="shield-alert-outline" size={24} color={colors.warning} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.backupTitle, { color: colors.text }]}>Back up database</Text>
          <Text style={[styles.backupDesc, { color: colors.textSecondary }]}>
            Tap to export a database backup before deleting records.
          </Text>
        </View>
        <MaterialCommunityIcons name="download" size={22} color={colors.warning} />
      </TouchableOpacity>

      <View style={{ height: 40 }} />

      <ConfirmDialog
        visible={showDeleteConfirm}
        title="Delete Records?"
        message={`This will permanently delete all purchases, sales, and adjustments before ${formatDate(deleteBeforeDate.toISOString().split('T')[0])} and compact the database. This cannot be undone.`}
        confirmLabel={deleting ? 'Deleting...' : 'Delete & Compact'}
        destructive
        icon="delete-sweep"
        onConfirm={handleDeleteByDate}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 16 },
  card: { borderRadius: 16, padding: 20, borderWidth: 1, marginBottom: 16 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  cardTitle: { fontSize: 18, fontFamily: 'Manrope_700Bold' },
  cardDesc: { fontSize: 14, lineHeight: 20, marginBottom: 16 },
  sizeDisplay: { padding: 20, borderRadius: 12, alignItems: 'center', marginBottom: 16 },
  sizeValue: { fontSize: 28, fontWeight: '800' },
  sizeLabel: { fontSize: 13, marginTop: 4 },
  statsRow: { flexWrap: 'wrap', rowGap: 10, flexDirection: 'row', justifyContent: 'space-around' },
  statItem: { flexBasis: '50%', alignItems: 'center' },
  statValue: { fontSize: 18, fontWeight: '700' },
  statLabel: { fontSize: 12, marginTop: 2 },
  monthRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 0.5 },
  monthInfo: { gap: 4 },
  monthName: { fontSize: 15, fontWeight: '600' },
  monthCount: { fontSize: 14, fontWeight: '500' },
  reportBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  reportBadgeText: { fontSize: 11, fontWeight: '600' },
  dateButton: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 12, borderWidth: 1, gap: 10, marginBottom: 16 },
  dateText: { flex: 1, fontSize: 15, fontWeight: '600' },
  deleteBtn: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', padding: 16, borderRadius: 14, gap: 10 },
  deleteBtnText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  backupCard: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 14, borderWidth: 1, gap: 14 },
  backupTitle: { fontSize: 15, fontWeight: '700' },
  backupDesc: { fontSize: 13, marginTop: 2 },
});
