import RecordRow from '../components/RecordRow';
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  Modal,
  Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useAppAlert } from '../components/AppAlert';
import { useTheme } from '../theme/ThemeContext';
import { useAppStore } from '../store/useAppStore';
import {
  getOperationsLogs,
  getOperationsSummary,
  exportOperationsLogCsv,
  exportOperationsLogText,
} from '../database/queries/logQueries';
import {
  OperationLogEntry,
  OperationType,
  LogTimeFilter,
  OperationsSummary,
} from '../types';
import { formatDateTime, formatDate } from '../utils/dateHelpers';
import { formatCurrency, formatNumber } from '../utils/formatCurrency';
import { EmptyState } from '../components';
import { downloadBlob } from '../utils/downloadBlob';

export default function OperationsLogScreen() {
  const showAlert = useAppAlert();
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { refreshKey } = useAppStore();

  const [logs, setLogs] = useState<OperationLogEntry[]>([]);
  const [summary, setSummary] = useState<OperationsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filters
  const [selectedType, setSelectedType] = useState<OperationType | 'deleted'>('all');
  const [timeFilter, setTimeFilter] = useState<LogTimeFilter>('all');
  const [searchText, setSearchText] = useState('');

  // Selected item for detail modal
  const [selectedLog, setSelectedLog] = useState<OperationLogEntry | null>(null);

  const loadData = useCallback(async () => {
    try {
      const isDeletedOnly = selectedType === 'deleted';
      const actualType = isDeletedOnly ? 'all' : selectedType;

      const [logsData, summaryData] = await Promise.all([
        getOperationsLogs(
          db,
          {
            type: actualType,
            timeFilter,
            searchText,
            showDeletedOnly: isDeletedOnly,
          },
          300,
          0
        ),
        getOperationsSummary(db),
      ]);

      setLogs(logsData);
      setSummary(summaryData);
    } catch (err) {
      console.error('Error loading operations log:', err);
    } finally {
      setLoading(false);
    }
  }, [db, selectedType, timeFilter, searchText]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshKey]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const exportLog = async (format: 'txt' | 'csv') => {
    try {
      const asCsv = format === 'csv';
      const content = asCsv ? exportOperationsLogCsv(logs) : exportOperationsLogText(logs);
      const fileName = `operations_log_${Date.now()}.${format}`;
      const mimeType = asCsv ? 'text/csv' : 'text/plain';

      if (Platform.OS === 'web') {
        downloadBlob(new Blob([content], { type: `${mimeType};charset=utf-8` }), fileName);
        return;
      }

      const path = `${FileSystem.cacheDirectory}${fileName}`;
      await FileSystem.writeAsStringAsync(path, content);
      await Sharing.shareAsync(path, { mimeType, dialogTitle: 'Export Operations Log' });
    } catch (err) {
      showAlert('Export Failed', String(err));
    }
  };

  const handleExport = () => {
    showAlert('Export Operations Log', 'Choose a format for the audit log.', [
      { text: 'Cancel', style: 'cancel' },
      { text: Platform.OS === 'web' ? 'Download Text Summary' : 'Share Text Summary', onPress: () => exportLog('txt') },
      { text: 'Export CSV File', onPress: () => exportLog('csv') },
    ]);
  };

  // Helper styles based on op_type
  const getOpBadgeInfo = (op: OperationLogEntry) => {
    if (op.action === 'deleted') {
      return {
        label: 'DELETED',
        bgColor: colors.error + '20',
        textColor: colors.error,
        icon: 'trash-can-outline' as const,
      };
    }

    switch (op.op_type) {
      case 'purchase':
        return {
          label: 'PURCHASE',
          bgColor: '#10B98125',
          textColor: '#059669',
          icon: 'package-down' as const,
        };
      case 'sale':
        return {
          label: 'SALE',
          bgColor: '#3B82F625',
          textColor: '#2563EB',
          icon: 'package-up' as const,
        };
      case 'conversion':
        return {
          label: 'CONVERSION',
          bgColor: '#F59E0B25',
          textColor: '#D97706',
          icon: 'swap-horizontal-bold' as const,
        };
      case 'adjustment':
        return {
          label: 'ADJUSTMENT',
          bgColor: '#8B5CF625',
          textColor: '#7C3AED',
          icon: 'tune-vertical' as const,
        };
      case 'system':
      default:
        return {
          label: 'SYSTEM',
          bgColor: '#6B728025',
          textColor: '#4B5563',
          icon: 'shield-outline' as const,
        };
    }
  };

  const [showTotals, setShowTotals] = useState(false);
  const renderLogCard = ({ item }: { item: OperationLogEntry }) => {
    const dt = formatDateTime(item.op_timestamp || item.created_at);
    const type = item.op_type.charAt(0).toUpperCase() + item.op_type.slice(1);
    const status = item.action === 'deleted' ? 'Deleted ' : item.action === 'updated' ? 'Edited ' : '';
    return (
      <RecordRow title={item.item_name}
        detail={status + type + ' · ' + (dt.date || formatDate(item.op_date))}
        value={item.total_amount > 0 ? formatCurrency(item.total_amount) : item.quantity.toLocaleString('en-IN') + ' ' + item.unit_label}
        caption={dt.time} onPress={() => setSelectedLog(item)} />
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.tools, { backgroundColor: colors.surface }]}>
        <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: showTotals }}
          style={styles.tool} onPress={() => setShowTotals(!showTotals)}>
          <Text style={[styles.toolText, { color: colors.text }]}>All-time totals</Text>
          <MaterialCommunityIcons name={showTotals ? 'chevron-up' : 'chevron-down'} size={20} color={colors.text} />
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" style={styles.tool} onPress={handleExport}>
          <MaterialCommunityIcons name="tray-arrow-up" size={20} color={colors.text} />
          <Text style={[styles.toolText, { color: colors.text }]}>Export</Text>
        </TouchableOpacity>
      </View>

      {/* Summary KPI Strip */}
      {summary && showTotals && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.summaryScroll}
          style={[styles.summaryContainer, { backgroundColor: colors.surfaceElevated, borderBottomColor: colors.borderLight }]}
        >
          {/* Total Operations */}
          <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
            <Text style={[styles.summaryLabel, { color: colors.textTertiary }]}>All operations</Text>
            <Text style={[styles.summaryNumber, { color: colors.text }]}>{summary.totalCount}</Text>
          </View>

          {/* Purchases */}
          <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
            <Text style={[styles.summaryLabel, { color: '#059669' }]}>Purchases ({summary.purchaseCount})</Text>
            <Text style={[styles.summaryNumber, { color: colors.success }]}>
              {formatCurrency(summary.purchaseTotalAmount)}
            </Text>
          </View>

          {/* Sales */}
          <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
            <Text style={[styles.summaryLabel, { color: '#2563EB' }]}>Sales ({summary.saleCount})</Text>
            <Text style={[styles.summaryNumber, { color: colors.primary }]}>
              {formatCurrency(summary.saleTotalAmount)}
            </Text>
          </View>

          {/* Conversions */}
          <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
            <Text style={[styles.summaryLabel, { color: '#D97706' }]}>Conversions ({summary.conversionCount})</Text>
            <Text style={[styles.summaryNumber, { color: '#D97706' }]}>
              {formatNumber(summary.conversionCases)} <Text style={{ fontSize: 12 }}>cases</Text>
            </Text>
          </View>

          {/* Adjustments */}
          <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
            <Text style={[styles.summaryLabel, { color: '#7C3AED' }]}>Adjustments</Text>
            <Text style={[styles.summaryNumber, { color: '#7C3AED' }]}>{summary.adjustmentCount}</Text>
          </View>

          {/* Deleted */}
          {summary.deletedCount > 0 && (
            <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.error + '40' }]}>
              <Text style={[styles.summaryLabel, { color: colors.error }]}>Deleted</Text>
              <Text style={[styles.summaryNumber, { color: colors.error }]}>{summary.deletedCount}</Text>
            </View>
          )}
        </ScrollView>
      )}

      {/* Search Input Bar */}
      <View style={[styles.searchSection, { backgroundColor: colors.surface }]}>
        <View style={[styles.searchBox, { backgroundColor: colors.surfaceElevated, borderColor: colors.borderLight }]}>
          <MaterialCommunityIcons name="magnify" size={20} color={colors.textTertiary} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search the log"
            placeholderTextColor={colors.textTertiary}
            value={searchText}
            onChangeText={setSearchText}
            clearButtonMode="while-editing"
          />
          {searchText.length > 0 && Platform.OS !== 'ios' && (
            <TouchableOpacity onPress={() => setSearchText('')}>
              <MaterialCommunityIcons name="close-circle" size={18} color={colors.textTertiary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Time Range Pills */}
      <View style={[styles.filtersContainer, { backgroundColor: colors.surface }]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.timeFilterScroll}
        >
          {(
            [
              { key: 'all', label: 'All time' },
              { key: 'today', label: 'Today' },
              { key: 'yesterday', label: 'Yesterday' },
              { key: 'week', label: 'Past 7 days' },
              { key: 'month', label: 'This month' },
            ] as const
          ).map((t) => {
            const isSelected = timeFilter === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                style={[
                  styles.timePill,
                  {
                    backgroundColor: isSelected ? colors.primary : colors.surfaceElevated,
                    borderColor: isSelected ? colors.primary : colors.borderLight,
                  },
                ]}
                onPress={() => setTimeFilter(t.key)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.timePillText,
                    { color: isSelected ? '#FFFFFF' : colors.textSecondary },
                  ]}
                >
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Category Pills (All, Purchases, Sales, Conversions, Adjustments, Deleted) */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryScroll}
        >
          {(
            [
              { key: 'all', label: 'All' },
              { key: 'purchase', label: 'Purchases' },
              { key: 'sale', label: 'Sales' },
              { key: 'conversion', label: 'Conversions' },
              { key: 'adjustment', label: 'Adjustments' },
              { key: 'deleted', label: 'Deleted' },
            ] as const
          ).map((cat) => {
            const isSelected = selectedType === cat.key;
            return (
              <TouchableOpacity
                key={cat.key}
                style={[
                  styles.categoryPill,
                  {
                    backgroundColor: isSelected ? colors.text : colors.card,
                    borderColor: isSelected ? colors.text : colors.borderLight,
                  },
                ]}
                onPress={() => setSelectedType(cat.key)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.categoryPillText,
                    { color: isSelected ? colors.background : colors.textSecondary },
                  ]}
                >
                  {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Main List */}
      <FlatList
        data={logs}
        keyExtractor={(item) => item.id}
        renderItem={renderLogCard}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.primary]}
          />
        }
        ListEmptyComponent={
          loading ? undefined : (
            <EmptyState
              icon="clipboard-text-clock-outline"
              title="No operations found"
              message={
                searchText || selectedType !== 'all' || timeFilter !== 'all'
                  ? 'Try another search or date range.'
                  : 'New stock changes will appear here.'
              }
            />
          )
        }
      />

      {/* Detailed View Modal */}
      <Modal
        visible={!!selectedLog}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedLog(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            {selectedLog && (
              <>
                {/* Modal Header */}
                <View style={[styles.modalHeader, { borderBottomColor: colors.borderLight }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.modalSubtitle, { color: colors.textTertiary }]}>
                      Operation details
                    </Text>
                    <Text style={[styles.modalTitle, { color: colors.text }]}>
                      {selectedLog.item_name}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={[styles.modalCloseBtn, { backgroundColor: colors.background }]}
                    onPress={() => setSelectedLog(null)}
                  >
                    <MaterialCommunityIcons name="close" size={20} color={colors.text} />
                  </TouchableOpacity>
                </View>

                {/* Modal Body */}
                <ScrollView contentContainerStyle={styles.modalBody}>
                  {/* Status & Type Banner */}
                  <View style={styles.modalRow}>
                    <Text style={[styles.modalFieldLabel, { color: colors.textTertiary }]}>
                      Type & Status:
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      <View
                        style={[
                          styles.badge,
                          { backgroundColor: getOpBadgeInfo(selectedLog).bgColor },
                        ]}
                      >
                        <Text
                          style={[
                            styles.badgeText,
                            { color: getOpBadgeInfo(selectedLog).textColor },
                          ]}
                        >
                          {selectedLog.op_type.toUpperCase()}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.actionBadge,
                          {
                            backgroundColor:
                              selectedLog.action === 'deleted'
                                ? colors.error + '20'
                                : colors.success + '20',
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.actionBadgeText,
                            {
                              color:
                                selectedLog.action === 'deleted' ? colors.error : colors.success,
                            },
                          ]}
                        >
                          {selectedLog.action.toUpperCase()}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* Date & Time */}
                  <View style={styles.modalRow}>
                    <Text style={[styles.modalFieldLabel, { color: colors.textTertiary }]}>
                      Date & Time:
                    </Text>
                    <Text style={[styles.modalFieldValue, { color: colors.text }]}>
                      {formatDateTime(selectedLog.op_timestamp || selectedLog.created_at).full}
                    </Text>
                  </View>

                  {/* Quantity & Unit */}
                  <View style={styles.modalRow}>
                    <Text style={[styles.modalFieldLabel, { color: colors.textTertiary }]}>
                      Quantity:
                    </Text>
                    <Text style={[styles.modalFieldValue, { color: colors.text, fontWeight: '700' }]}>
                      {selectedLog.quantity.toLocaleString('en-IN')} {selectedLog.unit_label}
                    </Text>
                  </View>

                  {/* Unit Rate */}
                  {selectedLog.rate > 0 && (
                    <View style={styles.modalRow}>
                      <Text style={[styles.modalFieldLabel, { color: colors.textTertiary }]}>
                        Rate:
                      </Text>
                      <Text style={[styles.modalFieldValue, { color: colors.text }]}>
                        {formatCurrency(selectedLog.rate)} / {selectedLog.unit_label}
                      </Text>
                    </View>
                  )}

                  {/* Total Value */}
                  {selectedLog.total_amount > 0 && (
                    <View style={styles.modalRow}>
                      <Text style={[styles.modalFieldLabel, { color: colors.textTertiary }]}>
                        Total Amount:
                      </Text>
                      <Text
                        style={[
                          styles.modalFieldValue,
                          { color: colors.primary, fontWeight: '800', fontSize: 16 },
                        ]}
                      >
                        {formatCurrency(selectedLog.total_amount)}
                      </Text>
                    </View>
                  )}

                  {/* Party */}
                  {selectedLog.party ? (
                    <View style={styles.modalRow}>
                      <Text style={[styles.modalFieldLabel, { color: colors.textTertiary }]}>
                        {selectedLog.op_type === 'purchase' ? 'Supplier:' : 'Customer:'}
                      </Text>
                      <Text style={[styles.modalFieldValue, { color: colors.text, fontWeight: '600' }]}>
                        {selectedLog.party}
                      </Text>
                    </View>
                  ) : null}

                  {/* Details / Notes */}
                  {selectedLog.details ? (
                    <View style={{ marginTop: 12 }}>
                      <Text style={[styles.modalFieldLabel, { color: colors.textTertiary, marginBottom: 4 }]}>
                        Notes & Details:
                      </Text>
                      <View style={[styles.modalDetailBox, { backgroundColor: colors.surfaceElevated }]}>
                        <Text style={[styles.modalDetailText, { color: colors.textSecondary }]}>
                          {selectedLog.details}
                        </Text>
                      </View>
                    </View>
                  ) : null}

                  <View style={{ marginTop: 16, paddingTop: 12, borderTopWidth: 0.5, borderTopColor: colors.borderLight }}>
                    <Text style={[styles.metaText, { color: colors.textTertiary }]}>
                      Record #{selectedLog.record_id} ({selectedLog.id})
                    </Text>
                    <Text style={[styles.metaText, { color: colors.textTertiary }]}>
                      Created: {selectedLog.created_at}
                    </Text>
                    {selectedLog.updated_at && (
                      <Text style={[styles.metaText, { color: colors.textTertiary }]}>
                        Updated: {selectedLog.updated_at}
                      </Text>
                    )}
                    {selectedLog.deleted_at && (
                      <Text style={[styles.metaText, { color: colors.error }]}>
                        Deleted: {selectedLog.deleted_at}
                      </Text>
                    )}
                  </View>
                </ScrollView>

                {/* Modal Footer */}
                <View style={[styles.modalFooter, { paddingBottom: 16 + insets.bottom, borderTopColor: colors.borderLight }]}>
                  <TouchableOpacity
                    style={[styles.modalDoneBtn, { backgroundColor: colors.primary }]}
                    onPress={() => setSelectedLog(null)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.modalDoneBtnText}>Close</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  tools: { paddingHorizontal: 16, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  tool: { minHeight: 48, flexDirection: 'row', gap: 6, alignItems: 'center' },
  toolText: { fontSize: 15, fontWeight: '600' },
  // Summary Strip
  summaryContainer: {
    // Horizontal ScrollViews otherwise compete with the list for vertical space.
    flexGrow: 0,
    flexShrink: 0,
    borderBottomWidth: 1,
  },
  summaryScroll: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 10,
  },
  summaryCard: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    minWidth: 110,
  },
  summaryLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 4,
  },
  summaryNumber: {
    fontSize: 16,
    fontWeight: '800',
  },
  // Search & Filters
  searchSection: {
    flexShrink: 0,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    minHeight: 40,
    paddingVertical: 8,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 0,
  },
  filtersContainer: {
    flexShrink: 0,
    paddingVertical: 8,
  },
  timeFilterScroll: {
    paddingHorizontal: 16,
    gap: 8,
    paddingBottom: 6,
  },
  timePill: {
    minHeight: 44, justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
  },
  timePillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  categoryScroll: {
    paddingHorizontal: 16,
    gap: 8,
    paddingTop: 2,
  },
  categoryPill: {
    minHeight: 44, justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  categoryPillText: {
    fontSize: 13,
    fontWeight: '700',
  },
  // List
  listContent: {
    padding: 16,
    paddingBottom: 60,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  actionBadge: {
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  actionBadgeText: {
    fontSize: 9,
    fontWeight: '800',
  },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 18,
    borderBottomWidth: 1,
  },
  modalSubtitle: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 44,
    height: 44,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: {
    padding: 18,
  },
  modalRow: {
    gap: 8, flexWrap: 'wrap',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  modalFieldLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  modalFieldValue: {
    flexShrink: 1,
    fontSize: 14,
  },
  modalDetailBox: {
    padding: 12,
    borderRadius: 8,
    marginTop: 4,
  },
  modalDetailText: {
    fontSize: 13,
    lineHeight: 18,
  },
  metaText: {
    fontSize: 11,
    marginBottom: 3,
  },
  modalFooter: {
    padding: 16,
    borderTopWidth: 1,
  },
  modalDoneBtn: {
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalDoneBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
    letterSpacing: 0.5,
  },
});
