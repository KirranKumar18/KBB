import { isFinishedBottle } from '../utils/materials';
import RecordRow from '../components/RecordRow';
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, ScrollView, TouchableOpacity, TextInput, RefreshControl, Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSQLiteContext } from 'expo-sqlite';
import { useTheme } from '../theme/ThemeContext';
import { layout } from '../theme/layout';
import { useAppStore } from '../store/useAppStore';
import { getPurchases, softDeletePurchase } from '../database/queries/purchaseQueries';
import { getAllPreformTypes } from '../database/queries/preformTypeQueries';
import { PurchaseWithType, PreformType } from '../types';
import { formatDate } from '../utils/dateHelpers';
import { formatCurrency } from '../utils/formatCurrency';
import { EmptyState, ConfirmDialog } from '../components';

export default function PurchaseListScreen({ navigation }: any) {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { purchaseFilter, setPurchaseFilter, refreshKey, triggerRefresh } = useAppStore();

  const [purchases, setPurchases] = useState<PurchaseWithType[]>([]);
  const [preformTypes, setPreformTypes] = useState<PreformType[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const loadPurchases = useCallback(async () => {
    try {
      const types = await getAllPreformTypes(db);
      setPreformTypes(types.filter(type => !isFinishedBottle(type.name)));
      const data = await getPurchases(db, {
        ...purchaseFilter,
        searchText,
        preformTypeId: selectedTypeFilter,
      }, 100, 0);
      setPurchases(data.filter(item => !isFinishedBottle(item.preform_name)));
    } catch (err) {
      console.error('Load purchases error:', err);
    }
  }, [db, purchaseFilter, searchText, selectedTypeFilter]);

  useEffect(() => {
    loadPurchases();
  }, [loadPurchases, refreshKey]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadPurchases();
    setRefreshing(false);
  };

  const handleDelete = async () => {
    if (deleteId === null) return;
    try {
      await softDeletePurchase(db, deleteId);
      triggerRefresh();
      setDeleteId(null);
    } catch (err) {
      console.error('Delete purchase error:', err);
    }
  };

  const renderItem = ({ item }: { item: PurchaseWithType }) => {
    const pack = 1;
    const qty = (item.quantity / (pack ?? 1)).toLocaleString('en-IN', { maximumFractionDigits: 3 });
    return (
      <RecordRow
        title={item.preform_name}
        detail={[item.supplier, formatDate(item.date)].filter(Boolean).join(' · ')}
        value={formatCurrency(item.total)}
        caption={'Qty ' + qty}
        onPress={() => navigation.navigate('EditPurchase', { purchaseId: item.id })}
        onDelete={() => setDeleteId(item.id)}
      />
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Search Bar */}
      <View style={[styles.searchBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <MaterialCommunityIcons name="magnify" size={20} color={colors.textTertiary} />
        <TextInput
          style={[styles.searchInput, { color: colors.text }]}
          value={searchText}
          onChangeText={setSearchText}
          placeholder="Search by supplier or notes..."
          placeholderTextColor={colors.textTertiary}
        />
        {searchText.length > 0 && (
          <TouchableOpacity onPress={() => setSearchText('')}>
            <MaterialCommunityIcons name="close-circle" size={18} color={colors.textTertiary} />
          </TouchableOpacity>
        )}
      </View>

      {/* Type Filter Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterScroll}
        style={styles.filterScrollView}
      >
        <TouchableOpacity
          style={[
            styles.filterChip,
            {
              backgroundColor: selectedTypeFilter === null ? colors.primary : colors.surfaceElevated,
              borderColor: selectedTypeFilter === null ? colors.primary : colors.border,
            },
          ]}
          onPress={() => setSelectedTypeFilter(null)}
        >
          <Text style={{ color: selectedTypeFilter === null ? '#FFF' : colors.text, fontSize: 13, fontWeight: '600' }}>
            All
          </Text>
        </TouchableOpacity>
        {preformTypes.map(type => (
          <TouchableOpacity
            key={type.id}
            style={[
              styles.filterChip,
              {
                backgroundColor: selectedTypeFilter === type.id ? colors.primary : colors.surfaceElevated,
                borderColor: selectedTypeFilter === type.id ? colors.primary : colors.border,
              },
            ]}
            onPress={() => setSelectedTypeFilter(type.id === selectedTypeFilter ? null : type.id)}
          >
            <Text style={{ color: selectedTypeFilter === type.id ? '#FFF' : colors.text, fontSize: 13, fontWeight: '600' }}>
              {type.name}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <FlatList
        data={purchases}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        keyExtractor={item => String(item.id)}
        renderItem={renderItem}
        contentContainerStyle={purchases.length === 0 ? styles.emptyContainer : styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />
        }
        ListEmptyComponent={
          <EmptyState
            icon="package-variant"
            title="No purchases found"
            message="Check your filters or add a purchase."
            actionLabel="Add Purchase"
            onAction={() => navigation.navigate('AddPurchase', { preformTypeId: selectedTypeFilter, materialName: preformTypes.find(type => type.id === selectedTypeFilter)?.name })}
          />
        }
      />

      {/* FAB */}
      <TouchableOpacity
        style={[styles.fab, { backgroundColor: colors.primary }]}
        accessibilityRole="button"
        accessibilityLabel="Add purchase"
        onPress={() => navigation.navigate('AddPurchase', { preformTypeId: selectedTypeFilter, materialName: preformTypes.find(type => type.id === selectedTypeFilter)?.name })}
        activeOpacity={0.85}
      >
        <MaterialCommunityIcons name="plus" size={28} color="#FFFFFF" />
      </TouchableOpacity>

      <ConfirmDialog
        visible={deleteId !== null}
        title="Delete Purchase"
        message="This removes the purchase from stock and keeps it in the operations log."
        confirmLabel="Delete"
        destructive
        icon="trash-can-outline"
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  searchBar: {
    minHeight: layout.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    margin: 16,
    marginBottom: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
  },
  searchInput: { flex: 1, fontSize: 15 },
  filterScrollView: {
    flexGrow: 0,
    flexShrink: 0,
    marginBottom: 8,
  },
  filterScroll: {
    paddingHorizontal: 16,
    gap: 8,
    alignItems: 'center',
  },
  filterChip: {
    minHeight: layout.touchTarget,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  listContent: { padding: 16, paddingTop: 8, paddingBottom: 100 },
  emptyContainer: { flexGrow: 1 },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    ...Platform.select({
      android: { elevation: 6 },
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.2, shadowRadius: 6 },
    }),
  },
});
