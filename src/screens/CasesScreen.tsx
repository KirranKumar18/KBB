import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSQLiteContext } from 'expo-sqlite';
import { useTheme } from '../theme/ThemeContext';
import { useAppStore } from '../store/useAppStore';
import { formatNumber } from '../utils/formatCurrency';
import { formatDate } from '../utils/dateHelpers';
import { AppHeader, EmptyState } from '../components';
import { CASE_PRODUCTS, CaseProductConfig } from '../constants/cases';
import {
  getCaseProductionSummary,
  getCaseConversions,
  deleteCaseConversion,
  CaseProductionSummary,
} from '../database/queries/caseQueries';
import { CaseConversion } from '../types';

export default function CasesScreen({ navigation }: any) {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { refreshKey, triggerRefresh } = useAppStore();

  const [refreshing, setRefreshing] = useState(false);
  const [summary, setSummary] = useState<CaseProductionSummary | null>(null);
  const [conversions, setConversions] = useState<CaseConversion[]>([]);
  const [selectedFilter, setSelectedFilter] = useState<string>('all');

  const loadData = useCallback(async () => {
    try {
      const sum = await getCaseProductionSummary(db);
      setSummary(sum);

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
    Alert.alert(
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
              Alert.alert('Reversed', 'Conversion reversed and stock restored successfully.');
            } catch (err: any) {
              Alert.alert('Error', 'Failed to reverse conversion: ' + err.message);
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
      <AppHeader
        title="CASES"
        onProfilePress={() => navigation.navigate('Settings')}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />
        }
        showsVerticalScrollIndicator={false}
      >

        {/* Section: Standard Case Units & Available Inventory */}
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            STANDARD RATIOS & INVENTORY
          </Text>
        </View>

        <View style={styles.productsGrid}>
          {CASE_PRODUCTS.map((prod) => {
            const stat = summary?.byProduct.find((p) => p.key === prod.key);
            const availableCases = stat?.currentCasesAvailable ?? 0;
            const bottleStock = stat?.currentBottleStock ?? 0;

            return (
              <View
                key={prod.key}
                style={[
                  styles.productCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.cardTopRow}>
                  <View
                    style={[
                      styles.prodIconCircle,
                      { backgroundColor: prod.lightColor },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={prod.icon as any}
                      size={20}
                      color={prod.badgeColor}
                    />
                  </View>

                  <View style={[styles.ratioPill, { backgroundColor: prod.lightColor }]}>
                    <Text style={[styles.ratioPillText, { color: prod.badgeColor }]}>
                      {prod.bottlesPerCase}/cs
                    </Text>
                  </View>
                </View>

                <Text style={[styles.prodName, { color: colors.text }]}>{prod.volumeLabel}</Text>

                <View style={styles.stockInfoBlock}>
                  <Text style={[styles.stockLabel, { color: colors.textSecondary }]}>
                    Available Stock:
                  </Text>
                  <Text style={[styles.caseStockNum, { color: colors.text }]}>
                    {formatNumber(availableCases)}{' '}
                    <Text style={{ fontSize: 13, fontWeight: '500', color: colors.textSecondary }}>
                      Cases
                    </Text>
                  </Text>
                  <Text style={[styles.bottleStockNum, { color: colors.textTertiary }]}>
                    ({formatNumber(bottleStock)} bottles)
                  </Text>
                </View>

                <TouchableOpacity
                  style={[styles.cardConvertBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
                  onPress={() => navigation.navigate('AddCase', { initialProductKey: prod.key })}
                  activeOpacity={0.7}
                >
                  <MaterialCommunityIcons name="archive-arrow-down-outline" size={16} color={prod.badgeColor} />
                  <Text style={[styles.cardConvertBtnText, { color: colors.text }]}>Convert</Text>
                </TouchableOpacity>
              </View>
            );
          })}
        </View>

        {/* Section: Conversion Logs / History */}
        <View style={styles.historySectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>CONVERSION HISTORY</Text>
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
            title="No Conversions Yet"
            description="Tap '+ Convert' above to convert raw materials (preforms & caps) into water bottle cases."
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
                    style={styles.deleteConvBtn}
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
  heroCard: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 20,
  },
  heroStripe: {
    height: 4,
    width: '100%',
  },
  heroContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  heroTextCol: {
    flex: 1,
  },
  heroLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  heroValue: {
    fontSize: 26,
    fontWeight: '800',
  },
  heroSubText: {
    fontSize: 12,
    marginTop: 2,
  },
  quickConvertBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  quickConvertBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
    letterSpacing: 0.5,
    marginLeft: 4,
  },
  sectionHeaderRow: {
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  productsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
    marginBottom: 24,
  },
  productCard: {
    width: '48%',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  prodIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ratioPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  ratioPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  prodName: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 6,
  },
  stockInfoBlock: {
    marginBottom: 10,
  },
  stockLabel: {
    fontSize: 11,
  },
  caseStockNum: {
    fontSize: 18,
    fontWeight: '800',
  },
  bottleStockNum: {
    fontSize: 11,
  },
  cardConvertBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    gap: 4,
  },
  cardConvertBtnText: {
    fontSize: 12,
    fontWeight: '700',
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
