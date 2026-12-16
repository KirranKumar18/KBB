import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSQLiteContext } from 'expo-sqlite';
import { useAppAlert } from '../components/AppAlert';
import { useTheme } from '../theme/ThemeContext';
import { useAppStore } from '../store/useAppStore';
import { formatNumber } from '../utils/formatCurrency';
import { formatDate } from '../utils/dateHelpers';
import { EmptyState } from '../components';
import {

  getCaseConversions,
  deleteCaseConversion,

} from '../database/queries/caseQueries';
import { CaseConversion } from '../types';

export default function CasesScreen({ navigation }: any) {
  const showAlert = useAppAlert();
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { refreshKey, triggerRefresh } = useAppStore();

  const [refreshing, setRefreshing] = useState(false);
  const [conversions, setConversions] = useState<CaseConversion[]>([]);
  const [selectedFilter, setSelectedFilter] = useState<string>('all');

  const loadData = useCallback(async () => {
    try {


      const list = await getCaseConversions(db, 50, 0);
      setConversions(list);
    } catch (err) {
      console.error('Error loading cases data:', err);
    }
  }, [db]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshKey]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleDelete = (conv: CaseConversion) => {
    showAlert(
      'Reverse Conversion?',
      `Are you sure you want to reverse this conversion?\n\n• ${conv.cases_quantity} Cases of ${conv.bottle_name}\n\nThis will restore ${conv.preform_quantity} Preforms and ${conv.cap_quantity} Caps back to stock, and deduct ${conv.total_bottles} finished bottles.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reverse Conversion',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteCaseConversion(db, conv.id);
              triggerRefresh();
              showAlert('Reversed', 'Conversion reversed and stock restored successfully.');
            } catch (err: any) {
              showAlert('Error', 'Failed to reverse conversion: ' + err.message);
            }
          },
        },
      ]
    );
  };

  const filteredConversions = conversions.filter((c) => {
    if (selectedFilter === 'all') return true;
    return c.bottle_name.toLowerCase().includes(selectedFilter.toLowerCase());
  });

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />
        }
        showsVerticalScrollIndicator={false}
      >

        <View style={styles.historySectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent conversions</Text>
          <Text style={[styles.historyCount, { color: colors.textSecondary }]}>
            {filteredConversions.length} records
          </Text>
        </View>

        {/* Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {['all', '500ml', '1ltr', '2ltr', '300ml'].map((f) => {
            const isSelected = selectedFilter === f;
            const label =
              f === 'all'
                ? 'All Sizes'
                : f === '1ltr'
                  ? '1 Liter'
                  : f === '2ltr'
                    ? '2 Liter'
                    : f;

            return (
              <TouchableOpacity
                key={f}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: isSelected ? colors.primary : colors.surface,
                    borderColor: isSelected ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => setSelectedFilter(f)}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    { color: isSelected ? '#FFFFFF' : colors.textSecondary },
                  ]}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Conversion List */}
        {filteredConversions.length === 0 ? (
          <EmptyState
            icon="archive-off-outline"
            title="No conversions yet"
            message="Convert raw materials into finished cases to see them here."
            actionLabel="Convert to cases"
            onAction={() => navigation.navigate('AddCase')}
          />
        ) : (
          <View style={styles.conversionsList}>
            {filteredConversions.map((conv) => (
              <View
                key={conv.id}
                style={[styles.convCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <View style={styles.convCardTop}>
                  <View style={styles.convBadgeRow}>
                    <View style={[styles.convTypeBadge, { backgroundColor: colors.surfaceElevated }]}>
                      <Text style={[styles.convTypeText, { color: colors.primary }]}>
                        {conv.bottle_name}
                      </Text>
                    </View>
                    <Text style={[styles.convDate, { color: colors.textSecondary }]}>
                      {formatDate(conv.date)}
                    </Text>
                  </View>

                  <TouchableOpacity
                    accessibilityLabel="Reverse conversion" style={styles.deleteConvBtn}
                    onPress={() => handleDelete(conv)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <MaterialCommunityIcons name="trash-can-outline" size={18} color={colors.error} />
                  </TouchableOpacity>
                </View>

                <View style={styles.convMainRow}>
                  <View>
                    <Text style={[styles.convCasesCount, { color: colors.text }]}>
                      +{formatNumber(conv.cases_quantity)} Cases
                    </Text>
                    <Text style={[styles.convBottlesCount, { color: colors.textSecondary }]}>
                      {formatNumber(conv.total_bottles)} bottles total ({conv.bottles_per_case}/case)
                    </Text>
                  </View>
                </View>

                {/* Deducted Raw Materials Summary */}
                <View style={[styles.convDeductions, { backgroundColor: colors.surfaceElevated }]}>
                  <View style={styles.deductItem}>
                    <MaterialCommunityIcons name="minus" size={14} color={colors.error} />
                    <Text style={[styles.deductText, { color: colors.textSecondary }]}>
                      {formatNumber(conv.preform_quantity)} {conv.preform_name}
                    </Text>
                  </View>

                  <View style={styles.deductItem}>
                    <MaterialCommunityIcons name="minus" size={14} color={colors.error} />
                    <Text style={[styles.deductText, { color: colors.textSecondary }]}>
                      {formatNumber(conv.cap_quantity)} Caps
                    </Text>
                  </View>
                </View>

                {conv.notes ? (
                  <Text style={[styles.convNotes, { color: colors.textTertiary }]}>
                    Note: {conv.notes}
                  </Text>
                ) : null}
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  historySectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  historyCount: {
    fontSize: 12,
    fontWeight: '600',
  },
  filterScroll: {
    gap: 8,
    paddingBottom: 14,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
    borderWidth: 1,
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  conversionsList: {
    gap: 12,
  },
  convCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
  },
  convCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  convBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  convTypeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  convTypeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  convDate: {
    fontSize: 12,
  },
  deleteConvBtn: {
    padding: 4,
  },
  convMainRow: {
    marginBottom: 8,
  },
  convCasesCount: {
    fontSize: 18,
    fontWeight: '800',
  },
  convBottlesCount: {
    fontSize: 12,
    marginTop: 1,
  },
  convDeductions: {
    borderRadius: 8,
    padding: 8,
    gap: 4,
  },
  deductItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  deductText: {
    fontSize: 12,
    fontWeight: '600',
  },
  convNotes: {
    fontSize: 11,
    marginTop: 8,
    fontStyle: 'italic',
  },
});
