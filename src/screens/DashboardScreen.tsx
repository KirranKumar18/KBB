import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Pressable, useWindowDimensions,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Svg, { Path, Line, Circle, G } from 'react-native-svg';
import { useSQLiteContext } from 'expo-sqlite';
import { useTheme } from '../theme/ThemeContext';
import { useAppStore } from '../store/useAppStore';
import { useAuthStore } from '../store/useAuthStore';
import { getDashboardStockSummary } from '../database/queries/inventoryQueries';
import { getDailySalesByProduct } from '../database/queries/salesQueries';
import { getSetting, setSetting } from '../database/queries/settingsQueries';
import { formatCurrency, formatNumber } from '../utils/formatCurrency';

import { EmptyState, AppHeader } from '../components';
import { getCaseProductConfig, CASE_PRODUCTS } from '../constants/cases';

type StockFilterTab = 'products' | 'raw_material';

const PRODUCT_ORDER_KEYS: { [key: string]: number } = {
  '300ml': 1,
  '500ml': 2,
  '1ltr': 3,
  '2ltr': 4,
};

// Chart line colors for each product
const PRODUCT_LINE_COLORS: { [key: string]: string } = {
  '300ml': '#EA580C',
  '500ml': '#0284C7',
  '1ltr': '#0D9488',
  '2ltr': '#7C3AED',
};

interface ProductSalesData {
  key: string;
  displayName: string;
  color: string;
  // Each entry: { date, cases, revenue }
  dailyData: { date: string; cases: number; revenue: number }[];
}

export default function DashboardScreen({ navigation }: any) {
  const db = useSQLiteContext();
  const { width: screenWidth } = useWindowDimensions();
  const { colors } = useTheme();
  const { stockSummaries, setStockSummaries, refreshKey } = useAppStore();
  const [refreshing, setRefreshing] = useState(false);

  // Stock filter tab: 'products' (all 4 bottles) or 'raw_material' (the others)
  const [stockTab, setStockTab] = useState<StockFilterTab>('products');
  const { isBoss } = useAuthStore();
  const canPurchase = isBoss();

  // Per-product sales chart data
  const [productSalesData, setProductSalesData] = useState<ProductSalesData[]>([]);
  const [chartDates, setChartDates] = useState<string[]>([]);
  const [totalSalesRevenue, setTotalSalesRevenue] = useState(0);

  const loadData = useCallback(async () => {
    try {
      const summaries = await getDashboardStockSummary(db);
      setStockSummaries(summaries);

      // Load saved stock filter tab preference
      const savedTab = await getSetting(db, 'dashboard_stock_tab');
      if (savedTab === 'products' || savedTab === 'raw_material') {
        setStockTab(savedTab);
      }

      // Load per-product daily sales for the chart
      const salesByProduct = await getDailySalesByProduct(db, 30);

      // Build a map of all unique dates
      const allDates = new Set<string>();
      salesByProduct.forEach(row => allDates.add(row.date));
      const sortedDates = Array.from(allDates).sort();

      setChartDates(sortedDates);

      // Build per-product chart data
      const productDataMap: { [productKey: string]: { [date: string]: { cases: number; revenue: number } } } = {};

      CASE_PRODUCTS.forEach(cfg => {
        productDataMap[cfg.key] = {};
      });

      let totalRev = 0;
      salesByProduct.forEach(row => {
        const cfg = getCaseProductConfig(row.preform_name);
        if (cfg) {
          const existing = productDataMap[cfg.key][row.date] || { cases: 0, revenue: 0 };
          const casesSold = Math.floor(row.total / cfg.bottlesPerCase);
          existing.cases += casesSold;
          existing.revenue += row.revenue;
          productDataMap[cfg.key][row.date] = existing;
          totalRev += row.revenue;
        }
      });

      setTotalSalesRevenue(totalRev);

      const chartData: ProductSalesData[] = [...CASE_PRODUCTS]
        .sort((a, b) => (PRODUCT_ORDER_KEYS[a.key] ?? 99) - (PRODUCT_ORDER_KEYS[b.key] ?? 99))
        .map(cfg => ({
          key: cfg.key,
          displayName: cfg.volumeLabel,
          color: PRODUCT_LINE_COLORS[cfg.key] || cfg.badgeColor,
          dailyData: sortedDates.map(date => {
            const d = productDataMap[cfg.key][date];
            return { date, cases: d?.cases || 0, revenue: d?.revenue || 0 };
          }),
        }));

      setProductSalesData(chartData);
    } catch (err) {
      console.error('Dashboard load error:', err);
    }
  }, [db, setStockSummaries]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData, refreshKey])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleSelectTab = async (tab: StockFilterTab) => {
    setStockTab(tab);
    await setSetting(db, 'dashboard_stock_tab', tab);
  };

  // 1. Products: all the 4 bottles [300, 500, 1lt, 2lt]
  const productSummaries = stockSummaries
    .filter(s => getCaseProductConfig(s.preform_name) !== undefined)
    .sort((a, b) => {
      const cfgA = getCaseProductConfig(a.preform_name);
      const cfgB = getCaseProductConfig(b.preform_name);
      const orderA = cfgA ? (PRODUCT_ORDER_KEYS[cfgA.key] ?? 99) : 99;
      const orderB = cfgB ? (PRODUCT_ORDER_KEYS[cfgB.key] ?? 99) : 99;
      return orderA - orderB;
    });

  // 2. Raw Material: show the others
  const rawMaterialSummaries = stockSummaries.filter(
    s => getCaseProductConfig(s.preform_name) === undefined
  );

  const displayedSummaries = stockTab === 'products' ? productSummaries : rawMaterialSummaries;

  // Build SVG multi-line chart for sales by product (in cases)
  const chartWidth = Math.max(280, Math.min(screenWidth, 720) - 64);
  const chartHeight = 160;
  const chartPaddingLeft = 36;
  const chartPaddingBottom = 20;
  const plotWidth = chartWidth - chartPaddingLeft - 8;
  const plotHeight = chartHeight - chartPaddingBottom - 8;

  // Find global max cases across all products for Y axis scaling
  let globalMaxCases = 1;
  productSalesData.forEach(pd => {
    pd.dailyData.forEach(d => {
      if (d.cases > globalMaxCases) globalMaxCases = d.cases;
    });
  });
  // Round up for nice axis labels
  const yAxisMax = Math.ceil(globalMaxCases * 1.15) || 5;

  // Generate SVG paths for each product line
  const productPaths = productSalesData.map(pd => {
    if (chartDates.length === 0) return { ...pd, path: '', dots: [] as { x: number; y: number }[] };

    const points = pd.dailyData.map((d, i) => {
      const x = chartPaddingLeft + (chartDates.length > 1 ? (i / (chartDates.length - 1)) * plotWidth : plotWidth / 2);
      const y = 8 + plotHeight - (d.cases / yAxisMax) * plotHeight;
      return { x, y };
    });

    const pathStr = points.length > 0
      ? `M ${points.map(p => `${p.x},${p.y}`).join(' L ')}`
      : '';

    return { ...pd, path: pathStr, dots: points };
  });

  // Y axis labels (0, mid, max)
  const yMid = Math.round(yAxisMax / 2);
  const yLabels = [
    { value: 0, y: 8 + plotHeight },
    { value: yMid, y: 8 + plotHeight - (yMid / yAxisMax) * plotHeight },
    { value: yAxisMax, y: 8 },
  ];

  // X axis date labels (show first, middle, last)
  const xDateLabels: { label: string; x: number }[] = [];
  if (chartDates.length > 0) {
    const formatShortDate = (d: string) => d.split('-').slice(1).join('/');
    xDateLabels.push({ label: formatShortDate(chartDates[0]), x: chartPaddingLeft });
    if (chartDates.length > 2) {
      const midIdx = Math.floor(chartDates.length / 2);
      xDateLabels.push({
        label: formatShortDate(chartDates[midIdx]),
        x: chartPaddingLeft + (midIdx / (chartDates.length - 1)) * plotWidth,
      });
    }
    xDateLabels.push({
      label: formatShortDate(chartDates[chartDates.length - 1]),
      x: chartPaddingLeft + plotWidth,
    });
  }

  const hasChartData = productSalesData.some(pd => pd.dailyData.some(d => d.cases > 0));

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
        {/* Current Stock Section Header */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Current Stock</Text>
          <TouchableOpacity
            style={[styles.adjustButton, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
            onPress={() => navigation.navigate('StockAdjustment')}
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons name="tune-variant" size={14} color={colors.primary} />
            <Text style={[styles.adjustButtonText, { color: colors.primary }]}>ADJUST STOCK</Text>
          </TouchableOpacity>
        </View>

        {/* Toggle Button: Products (all 4 bottles) vs Raw Material (the others) */}
        <View style={[styles.stockToggleContainer, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
          <TouchableOpacity
            style={[
              styles.stockToggleBtn,
              stockTab === 'products' && [styles.stockToggleBtnActive, { backgroundColor: colors.primary }],
            ]}
            onPress={() => handleSelectTab('products')}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons
              name="bottle-wine-outline"
              size={15}
              color={stockTab === 'products' ? '#FFFFFF' : colors.textSecondary}
            />
            <Text
              style={[
                styles.stockToggleBtnText,
                { color: stockTab === 'products' ? '#FFFFFF' : colors.textSecondary },
                stockTab === 'products' && styles.stockToggleBtnTextActive,
              ]}
            >
              PRODUCTS ({productSummaries.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.stockToggleBtn,
              stockTab === 'raw_material' && [styles.stockToggleBtnActive, { backgroundColor: colors.primary }],
            ]}
            onPress={() => handleSelectTab('raw_material')}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons
              name="cube-outline"
              size={15}
              color={stockTab === 'raw_material' ? '#FFFFFF' : colors.textSecondary}
            />
            <Text
              style={[
                styles.stockToggleBtnText,
                { color: stockTab === 'raw_material' ? '#FFFFFF' : colors.textSecondary },
                stockTab === 'raw_material' && styles.stockToggleBtnTextActive,
              ]}
            >
              RAW MATERIAL ({rawMaterialSummaries.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Stock Grid - ONLY show numbers, no min/loose/extras */}
        {displayedSummaries.length === 0 ? (
          <EmptyState
            icon={stockTab === 'products' ? 'bottle-wine-outline' : 'package-variant'}
            title={stockTab === 'products' ? 'No products found' : 'No raw materials found'}
            message={
              stockTab === 'products'
                ? 'No finished bottle products found in stock.'
                : 'No raw materials found in stock.'
            }
            actionLabel={canPurchase ? 'Add Purchase' : 'Add Sale'}
            onAction={() => navigation.navigate(canPurchase ? 'AddPurchase' : 'AddSale')}
          />
        ) : (
          <View style={styles.stockGrid}>
            {displayedSummaries.map((summary) => {
              const isProduct = stockTab === 'products';
              const cfg = getCaseProductConfig(summary.preform_name);
              const bottlesPerCase = cfg?.bottlesPerCase || 1;
              const casesCount = Math.floor(Math.max(0, summary.current_stock) / bottlesPerCase);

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
                  <View style={[styles.cardStripe, { backgroundColor: colors.primary }]} />

                  <View style={styles.stockCardInner}>
                    <Text
                      style={[styles.stockSizeLabel, { color: colors.textSecondary }]}
                      numberOfLines={1}
                    >
                      {isProduct && cfg ? cfg.displayName : summary.preform_name}
                    </Text>

                    <Text style={[styles.stockValue, { color: colors.text }]}>
                      {isProduct
                        ? formatNumber(casesCount)
                        : formatNumber(summary.current_stock)
                      }
                    </Text>
                    <Text style={[styles.stockUnit, { color: colors.textSecondary }]}>
                      {isProduct ? (casesCount === 1 ? 'Case' : 'Cases') : (summary.unit_label || 'units')}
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

        {/* Sales Graph Card - 4 product lines showing sales in cases */}
        <View style={[styles.chartCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.chartHeader}>
            <View>
              <Text style={[styles.chartTitle, { color: colors.text }]}>
                SALES (LAST 30 DAYS)
              </Text>
              <Text style={[styles.chartSubtitle, { color: colors.textSecondary }]}>
                Sales in cases per product • Revenue: {formatCurrency(totalSalesRevenue)}
              </Text>
            </View>
            <MaterialCommunityIcons name="chart-line" size={18} color={colors.primary} />
          </View>

          {/* Legend */}
          <View style={styles.legendRow}>
            {productSalesData.map(pd => (
              <View key={pd.key} style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: pd.color }]} />
                <Text style={[styles.legendText, { color: colors.textSecondary }]}>
                  {pd.displayName}
                </Text>
              </View>
            ))}
          </View>

          {hasChartData ? (
            <View style={styles.chartSvgContainer}>
              <Svg width={chartWidth} height={chartHeight}>
                {/* Y axis guidelines */}
                {yLabels.map((yl, idx) => (
                  <G key={`yg-${idx}`}>
                    <Line
                      x1={chartPaddingLeft}
                      y1={yl.y}
                      x2={chartWidth - 8}
                      y2={yl.y}
                      stroke={colors.borderLight}
                      strokeDasharray="4, 4"
                      strokeWidth="1"
                    />
                  </G>
                ))}

                {/* Product lines */}
                {productPaths.map(pp => (
                  pp.path ? (
                    <G key={`line-${pp.key}`}>
                      <Path
                        d={pp.path}
                        fill="none"
                        stroke={pp.color}
                        strokeWidth={2.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      {/* End dot */}
                      {pp.dots.length > 0 && (
                        <Circle
                          cx={pp.dots[pp.dots.length - 1].x}
                          cy={pp.dots[pp.dots.length - 1].y}
                          r={3.5}
                          fill={pp.color}
                        />
                      )}
                    </G>
                  ) : null
                ))}
              </Svg>

              {/* Y axis labels */}
              <View style={[styles.yAxisLabels, { height: chartHeight }]}>
                {yLabels.map((yl, idx) => (
                  <Text
                    key={`yl-${idx}`}
                    style={[
                      styles.yAxisText,
                      { color: colors.textTertiary, top: yl.y - 6 },
                    ]}
                  >
                    {yl.value}
                  </Text>
                ))}
              </View>
            </View>
          ) : (
            <View style={styles.emptyChartContainer}>
              <MaterialCommunityIcons name="chart-line-variant" size={40} color={colors.borderLight} />
              <Text style={[styles.emptyChartText, { color: colors.textTertiary }]}>
                No sales data yet
              </Text>
            </View>
          )}

          {/* X axis date labels */}
          {hasChartData && (
            <View style={styles.chartDatesRow}>
              {xDateLabels.map((d, idx) => (
                <Text key={idx} style={[styles.chartDateText, { color: colors.textTertiary }]}>
                  {d.label}
                </Text>
              ))}
            </View>
          )}
        </View>

        <View style={{ height: 24 }} />
      </ScrollView>

      <View style={[styles.footer, { backgroundColor: colors.background, borderTopColor: colors.borderLight }]}>
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('Features')}
          style={({ pressed }) => [
            styles.featuresBtn,
            { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <MaterialCommunityIcons name="view-grid-outline" size={20} color="#FFFFFF" />
          <Text style={styles.featuresBtnText}>All features</Text>
          <MaterialCommunityIcons name="arrow-right" size={20} color="#FFFFFF" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 20,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  // Card Stripe
  cardStripe: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  // Section Header
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.2,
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
  // Toggle: Products (4 bottles) vs Raw Material (the others)
  stockToggleContainer: {
    flexDirection: 'row',
    borderRadius: 8,
    borderWidth: 1,
    padding: 3,
    marginBottom: 14,
    gap: 4,
  },
  stockToggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 6,
    gap: 6,
  },
  stockToggleBtnActive: {
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
  },
  stockToggleBtnText: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  stockToggleBtnTextActive: {
    fontWeight: '700',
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
    borderRadius: 6,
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
    fontSize: 28,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.5,
  },
  stockUnit: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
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
  // Chart Card
  chartCard: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 16,
    marginBottom: 16,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  chartTitle: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  chartSubtitle: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  // Legend
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 14,
    marginTop: 4,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 11,
    fontWeight: '600',
  },
  // Chart SVG
  chartSvgContainer: {
    position: 'relative',
  },
  yAxisLabels: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 32,
  },
  yAxisText: {
    position: 'absolute',
    fontSize: 9,
    fontWeight: '600',
    textAlign: 'right',
    width: 30,
  },
  emptyChartContainer: {
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyChartText: {
    fontSize: 13,
    fontWeight: '500',
  },
  chartDatesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingLeft: 36,
  },
  chartDateText: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  footer: {
    padding: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  featuresBtn: {
    minHeight: 52,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  featuresBtnText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
