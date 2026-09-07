import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Dimensions,
  Modal, TouchableWithoutFeedback,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Svg, { Path, Line } from 'react-native-svg';
import { useSQLiteContext } from 'expo-sqlite';
import { useTheme } from '../theme/ThemeContext';
import { useAppStore } from '../store/useAppStore';
import { useAuthStore } from '../store/useAuthStore';
import { getDashboardStockSummary } from '../database/queries/inventoryQueries';
import { getDailyPurchaseTotals } from '../database/queries/purchaseQueries';
import { getDailySaleTotals } from '../database/queries/salesQueries';
import { getSetting, setSetting } from '../database/queries/settingsQueries';
import { formatCurrency, formatCurrencyCompact, formatNumber } from '../utils/formatCurrency';
import { StockSummary } from '../types';
import { EmptyState, AppHeader } from '../components';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function DashboardScreen({ navigation }: any) {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { stockSummaries, setStockSummaries, refreshKey } = useAppStore();
  const [refreshing, setRefreshing] = useState(false);
  const [trendPoints, setTrendPoints] = useState<number[]>([]);
  const [trendDates, setTrendDates] = useState<string[]>([]);

  // Essentials filter state
  const [essentialIds, setEssentialIds] = useState<number[] | null>(null);
  const [showEssentialsModal, setShowEssentialsModal] = useState(false);
  const [tempSelectedIds, setTempSelectedIds] = useState<number[]>([]);
  const { isBoss } = useAuthStore();
  const canPurchase = isBoss();

  const loadData = useCallback(async () => {
    try {
      const summaries = await getDashboardStockSummary(db);
      setStockSummaries(summaries);

      // Load saved essentials preference
      const savedEssentials = await getSetting(db, 'dashboard_essentials');
      if (savedEssentials) {
        try {
          const parsed = JSON.parse(savedEssentials);
          if (Array.isArray(parsed)) {
            setEssentialIds(parsed);
          }
        } catch {}
      }

      const pData = await getDailyPurchaseTotals(db, 30);
      const sData = await getDailySaleTotals(db, 30);

      // Create aggregated trend for sparkline (in - out balance over past 30 days)
      const dateMap: { [date: string]: { in: number; out: number } } = {};
      pData.forEach(p => {
        dateMap[p.date] = { in: p.total, out: dateMap[p.date]?.out || 0 };
      });
      sData.forEach(s => {
        dateMap[s.date] = { in: dateMap[s.date]?.in || 0, out: s.total };
      });

      const sortedDates = Object.keys(dateMap).sort();
      if (sortedDates.length > 0) {
        let cumulative = 0;
        const points = sortedDates.map(d => {
          cumulative += (dateMap[d].in - dateMap[d].out);
          return cumulative;
        });
        setTrendPoints(points);
        setTrendDates([
          sortedDates[0].split('-').slice(1).join('/'),
          sortedDates[Math.floor(sortedDates.length / 2)].split('-').slice(1).join('/'),
          sortedDates[sortedDates.length - 1].split('-').slice(1).join('/'),
        ]);
      } else {
        setTrendPoints([4200, 4800, 4600, 5200, 6100, 5900, 6800, 7400, 8100, 8630]);
        setTrendDates(['Day 1', 'Day 15', 'Day 30']);
      }
    } catch (err) {
      console.error('Dashboard load error:', err);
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

  // In total inventory, track only finished bottles
  const bottleSummaries = stockSummaries.filter(
    s => s.preform_name.toLowerCase().includes('bottle') && !s.preform_name.toLowerCase().startsWith('label')
  );
  const totalInventory = bottleSummaries.reduce((sum, s) => sum + s.current_stock, 0);
  const totalIn = bottleSummaries.reduce((sum, s) => sum + s.month_purchases, 0);
  const totalOut = bottleSummaries.reduce((sum, s) => sum + s.month_sales, 0);
  const hasLowStock = bottleSummaries.some(s => s.current_stock <= s.low_stock_threshold);

  const totalRevenue = stockSummaries.reduce((sum, s) => sum + (s.month_sales * s.avg_sale_rate), 0);
  const totalCost = stockSummaries.reduce((sum, s) => sum + (s.month_purchases * s.avg_purchase_rate), 0);
  const grossMargin = totalRevenue - totalCost;

  const isEssentialsActive = essentialIds !== null && essentialIds.length > 0;
  const displayedSummaries = isEssentialsActive
    ? stockSummaries.filter(s => essentialIds.includes(s.preform_type_id))
    : stockSummaries;

  const handleOpenEssentials = () => {
    if (essentialIds !== null) {
      setTempSelectedIds([...essentialIds]);
    } else {
      setTempSelectedIds(stockSummaries.map(s => s.preform_type_id));
    }
    setShowEssentialsModal(true);
  };

  const toggleEssentialItem = (id: number) => {
    setTempSelectedIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleSelectAllEssentials = () => {
    setTempSelectedIds(stockSummaries.map(s => s.preform_type_id));
  };

  const handleClearAllEssentials = () => {
    setTempSelectedIds([]);
  };

  const handleSaveEssentials = async () => {
    await setSetting(db, 'dashboard_essentials', JSON.stringify(tempSelectedIds));
    setEssentialIds(tempSelectedIds);
    setShowEssentialsModal(false);
  };

  // Build SVG path for sparkline
  const chartWidth = Math.max(280, SCREEN_WIDTH - 64);
  const chartHeight = 80;
  const minVal = Math.min(...(trendPoints.length ? trendPoints : [0]));
  const maxVal = Math.max(...(trendPoints.length ? trendPoints : [1]));
  const range = maxVal === minVal ? 1 : maxVal - minVal;

  const pointsFormatted = trendPoints.map((pt, i) => {
    const x = (i / Math.max(1, trendPoints.length - 1)) * chartWidth;
    const y = chartHeight - ((pt - minVal) / range) * (chartHeight - 16) - 8;
    return `${x},${y}`;
  });

  const linePath = pointsFormatted.length > 0 ? `M ${pointsFormatted.join(' L ')}` : '';
  const areaPath = pointsFormatted.length > 0
    ? `M ${pointsFormatted.join(' L ')} L ${chartWidth},${chartHeight} L 0,${chartHeight} Z`
    : '';

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AppHeader title="PREFORM STOCK" onProfilePress={() => navigation.navigate('Settings')} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Total Inventory Status Banner */}
        <View style={[styles.heroCard, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
          <View style={[styles.cardStripe, { backgroundColor: hasLowStock ? colors.warning : colors.primary }]} />
          
          <View style={styles.heroTopRow}>
            <View>
              <Text style={[styles.heroLabel, { color: colors.textSecondary }]}>TOTAL BOTTLE INVENTORY</Text>
              <Text style={[styles.heroCount, { color: colors.text }]}>
                {formatNumber(totalInventory)}
              </Text>
            </View>

            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor: hasLowStock ? colors.warningLight : colors.successLight,
                  borderColor: hasLowStock ? colors.warning : colors.primary,
                },
              ]}
            >
              <MaterialCommunityIcons
                name={hasLowStock ? 'alert-circle-outline' : 'check-circle'}
                size={16}
                color={hasLowStock ? colors.warning : colors.primary}
              />
              <Text
                style={[
                  styles.statusBadgeText,
                  { color: hasLowStock ? colors.warning : colors.primary },
                ]}
              >
                {hasLowStock ? 'Attention' : 'Stable'}
              </Text>
            </View>
          </View>

          <View style={styles.heroMovementRow}>
            <View style={styles.movementItem}>
              <MaterialCommunityIcons name="arrow-up" size={16} color={colors.primary} />
              <Text style={[styles.movementText, { color: colors.textSecondary }]}>
                +{formatNumber(totalIn)} in
              </Text>
            </View>
            <View style={styles.movementItem}>
              <MaterialCommunityIcons name="arrow-down" size={16} color={colors.error} />
              <Text style={[styles.movementText, { color: colors.textSecondary }]}>
                -{formatNumber(totalOut)} out
              </Text>
            </View>
          </View>
        </View>

        {/* Current Stock Section Header */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Current Stock</Text>
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={[
                styles.essentialsButton,
                {
                  backgroundColor: isEssentialsActive ? colors.primaryLight + '20' : colors.surfaceElevated,
                  borderColor: isEssentialsActive ? colors.primary : colors.border,
                },
              ]}
              onPress={handleOpenEssentials}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons
                name={isEssentialsActive ? 'star' : 'star-outline'}
                size={15}
                color={isEssentialsActive ? colors.primary : colors.textSecondary}
              />
              <Text
                style={[
                  styles.essentialsButtonText,
                  { color: isEssentialsActive ? colors.primary : colors.textSecondary },
                ]}
              >
                ESSENTIALS{isEssentialsActive ? ` (${essentialIds?.length})` : ''}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.adjustButton, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
              onPress={() => navigation.navigate('StockAdjustment')}
              activeOpacity={0.7}
            >
              <Text style={[styles.adjustButtonText, { color: colors.primary }]}>ADJUST STOCK</Text>
              <MaterialCommunityIcons name="tune-variant" size={15} color={colors.primary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Stock Grid */}
        {displayedSummaries.length === 0 ? (
          <EmptyState
            icon="package-variant"
            title={isEssentialsActive ? "No matching essentials" : "No inventory data yet"}
            message={
              isEssentialsActive
                ? "None of your selected essentials currently match. Tap 'ESSENTIALS' to adjust your selection."
                : "Add your first purchase or sale to see live stock levels here."
            }
            actionLabel={isEssentialsActive ? "Change Essentials" : (canPurchase ? "Add Purchase" : "Add Sale")}
            onAction={isEssentialsActive ? handleOpenEssentials : () => navigation.navigate(canPurchase ? 'AddPurchase' : 'AddSale')}
          />
        ) : (
          <View style={styles.stockGrid}>
            {displayedSummaries.map((summary) => {
              const isLow = summary.current_stock <= summary.low_stock_threshold;
              const stripeColor = isLow ? colors.warning : colors.primary;

              return (
                <View
                  key={summary.preform_type_id}
                  style={[
                    styles.stockCard,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <View style={[styles.cardStripe, { backgroundColor: stripeColor }]} />
                  
                  <View style={styles.stockCardInner}>
                    <Text style={[styles.stockSizeLabel, { color: colors.textSecondary }]}>
                      {summary.preform_name}
                    </Text>

                    <Text style={[styles.stockValue, { color: colors.text }]}>
                      {formatNumber(summary.current_stock)}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* Quick Actions (Stitch Button Pair) */}
        <View style={styles.quickActionsRow}>
          {canPurchase && (
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.primary }]}
              onPress={() => navigation.navigate('AddPurchase')}
              activeOpacity={0.85}
            >
              <MaterialCommunityIcons name="plus" size={18} color="#FFFFFF" />
              <Text style={styles.actionBtnText}>ADD PURCHASE</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: colors.accent, flex: canPurchase ? 1 : undefined, width: canPurchase ? undefined : '100%' }]}
            onPress={() => navigation.navigate('AddSale')}
            activeOpacity={0.85}
          >
            <MaterialCommunityIcons name="minus" size={18} color="#FFFFFF" />
            <Text style={styles.actionBtnText}>ADD SALE</Text>
          </TouchableOpacity>
        </View>

        {/* Financial Margin Card */}
        {stockSummaries.length > 0 && (
          <View style={[styles.financialCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.financialHeader}>
              <Text style={[styles.financialTitle, { color: colors.textSecondary }]}>
                THIS MONTH'S LEDGER SUMMARY
              </Text>
              <MaterialCommunityIcons name="currency-usd" size={18} color={colors.primary} />
            </View>
            <View style={styles.financialStatsRow}>
              <View style={styles.financialStatItem}>
                <Text style={[styles.financialStatLabel, { color: colors.textTertiary }]}>Revenue</Text>
                <Text style={[styles.financialStatValue, { color: colors.text }]}>
                  {formatCurrencyCompact(totalRevenue)}
                </Text>
              </View>
              <View style={[styles.financialDivider, { backgroundColor: colors.borderLight }]} />
              <View style={styles.financialStatItem}>
                <Text style={[styles.financialStatLabel, { color: colors.textTertiary }]}>Cost</Text>
                <Text style={[styles.financialStatValue, { color: colors.text }]}>
                  {formatCurrencyCompact(totalCost)}
                </Text>
              </View>
              <View style={[styles.financialDivider, { backgroundColor: colors.borderLight }]} />
              <View style={styles.financialStatItem}>
                <Text style={[styles.financialStatLabel, { color: colors.textTertiary }]}>Margin</Text>
                <Text
                  style={[
                    styles.financialStatValue,
                    { color: grossMargin >= 0 ? colors.primary : colors.error },
                  ]}
                >
                  {formatCurrencyCompact(grossMargin)}
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* 30-Day Trend Chart Card */}
        <View style={[styles.chartCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.chartHeader}>
            <Text style={[styles.chartTitle, { color: colors.textSecondary }]}>
              LAST 30 DAYS (TOTAL STOCK)
            </Text>
            <MaterialCommunityIcons name="chart-line" size={18} color={colors.textSecondary} />
          </View>

          <View style={styles.chartSvgContainer}>
            <Svg width={chartWidth} height={chartHeight}>
              {/* Dashed guidelines */}
              <Line
                x1="0"
                y1={chartHeight * 0.25}
                x2={chartWidth}
                y2={chartHeight * 0.25}
                stroke={colors.borderLight}
                strokeDasharray="4, 4"
                strokeWidth="1"
              />
              <Line
                x1="0"
                y1={chartHeight * 0.5}
                x2={chartWidth}
                y2={chartHeight * 0.5}
                stroke={colors.borderLight}
                strokeDasharray="4, 4"
                strokeWidth="1"
              />
              <Line
                x1="0"
                y1={chartHeight * 0.75}
                x2={chartWidth}
                y2={chartHeight * 0.75}
                stroke={colors.borderLight}
                strokeDasharray="4, 4"
                strokeWidth="1"
              />

              {/* Area Fill */}
              {areaPath ? (
                <Path d={areaPath} fill={colors.accent} opacity={0.12} />
              ) : null}

              {/* Trend Line */}
              {linePath ? (
                <Path
                  d={linePath}
                  fill="none"
                  stroke={colors.accent}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : null}
            </Svg>
          </View>

          <View style={styles.chartDatesRow}>
            {trendDates.map((d, idx) => (
              <Text key={idx} style={[styles.chartDateText, { color: colors.textTertiary }]}>
                {d}
              </Text>
            ))}
          </View>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Essentials Selection Modal */}
      <Modal
        visible={showEssentialsModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowEssentialsModal(false)}
      >
        <TouchableWithoutFeedback onPress={() => setShowEssentialsModal(false)}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback onPress={() => {}}>
              <View
                style={[
                  styles.essentialsModalContent,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <View style={[styles.modalHeader, { borderBottomColor: colors.borderLight }]}>
                  <View>
                    <Text style={[styles.modalTitle, { color: colors.text }]}>Dashboard Essentials</Text>
                    <Text style={[styles.modalSubtitle, { color: colors.textSecondary }]}>
                      Select items to display on your dashboard
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setShowEssentialsModal(false)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <MaterialCommunityIcons name="close" size={22} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>

                <View style={styles.essentialsQuickActions}>
                  <TouchableOpacity
                    style={[styles.quickActionButton, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
                    onPress={handleSelectAllEssentials}
                  >
                    <Text style={[styles.quickActionText, { color: colors.text }]}>Select All</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.quickActionButton, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
                    onPress={handleClearAllEssentials}
                  >
                    <Text style={[styles.quickActionText, { color: colors.textSecondary }]}>Clear All</Text>
                  </TouchableOpacity>
                  <Text style={[styles.selectedCountText, { color: colors.primary }]}>
                    {tempSelectedIds.length} / {stockSummaries.length} selected
                  </Text>
                </View>

                <ScrollView style={styles.essentialsList} showsVerticalScrollIndicator={false}>
                  {stockSummaries.map((item) => {
                    const isSelected = tempSelectedIds.includes(item.preform_type_id);
                    return (
                      <TouchableOpacity
                        key={item.preform_type_id}
                        style={[
                          styles.essentialItemRow,
                          {
                            backgroundColor: isSelected ? colors.primaryLight + '15' : 'transparent',
                            borderColor: isSelected ? colors.primary : colors.borderLight,
                          },
                        ]}
                        onPress={() => toggleEssentialItem(item.preform_type_id)}
                        activeOpacity={0.7}
                      >
                        <View style={styles.essentialItemInfo}>
                          <Text
                            style={[
                              styles.essentialItemName,
                              { color: isSelected ? colors.primary : colors.text, fontWeight: isSelected ? '700' : '600' },
                            ]}
                          >
                            {item.preform_name}
                          </Text>
                          <Text style={[styles.essentialItemStock, { color: colors.textTertiary }]}>
                            Stock: {formatNumber(item.current_stock)}
                          </Text>
                        </View>

                        <MaterialCommunityIcons
                          name={isSelected ? 'checkbox-marked' : 'checkbox-blank-outline'}
                          size={22}
                          color={isSelected ? colors.primary : colors.textTertiary}
                        />
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                <View style={[styles.modalFooter, { borderTopColor: colors.borderLight }]}>
                  <TouchableOpacity
                    style={[styles.saveEssentialsBtn, { backgroundColor: colors.primary }]}
                    onPress={handleSaveEssentials}
                    activeOpacity={0.85}
                  >
                    <MaterialCommunityIcons name="check" size={18} color="#FFFFFF" />
                    <Text style={styles.saveEssentialsBtnText}>APPLY SELECTION</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  // Total Inventory Banner
  heroCard: {
    borderWidth: 1,
    borderRadius: 4,
    padding: 16,
    marginBottom: 20,
    position: 'relative',
    overflow: 'hidden',
  },
  cardStripe: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingLeft: 6,
  },
  heroLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  heroCount: {
    fontSize: 32,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  heroMovementRow: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 10,
    paddingLeft: 6,
  },
  movementItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  movementText: {
    fontSize: 13,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  // Section Header
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  essentialsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
  },
  essentialsButtonText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  adjustButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
  },
  adjustButtonText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  // Stock Grid (2 columns)
  stockGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
  },
  stockCard: {
    minWidth: 150,
    flex: 1,
    borderWidth: 1,
    borderRadius: 4,
    position: 'relative',
    overflow: 'hidden',
  },
  stockCardInner: {
    padding: 14,
    paddingLeft: 16,
  },
  stockSizeLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  stockValue: {
    fontSize: 26,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.5,
  },
  // Essentials Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  essentialsModalContent: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '80%',
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  modalSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  essentialsQuickActions: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 10,
    gap: 8,
  },
  quickActionButton: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 4,
    borderWidth: 1,
  },
  quickActionText: {
    fontSize: 11,
    fontWeight: '600',
  },
  selectedCountText: {
    marginLeft: 'auto',
    fontSize: 11,
    fontWeight: '700',
  },
  essentialsList: {
    paddingHorizontal: 18,
    maxHeight: 340,
  },
  essentialItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 8,
  },
  essentialItemInfo: {
    flex: 1,
  },
  essentialItemName: {
    fontSize: 14,
  },
  essentialItemStock: {
    fontSize: 12,
    marginTop: 2,
  },
  modalFooter: {
    padding: 16,
    borderTopWidth: 1,
  },
  saveEssentialsBtn: {
    flexDirection: 'row',
    height: 48,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveEssentialsBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  // Quick Actions Pair
  quickActionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  actionBtn: {
    flex: 1,
    height: 48,
    borderRadius: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  // Financial Margin Card
  financialCard: {
    borderWidth: 1,
    borderRadius: 4,
    padding: 14,
    marginBottom: 16,
  },
  financialHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  financialTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  financialStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  financialStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  financialStatLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 2,
  },
  financialStatValue: {
    fontSize: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  financialDivider: {
    width: 1,
    height: 28,
  },
  // Chart Card
  chartCard: {
    borderWidth: 1,
    borderRadius: 4,
    padding: 16,
    marginBottom: 16,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  chartTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  chartSvgContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  chartDatesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  chartDateText: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
});
