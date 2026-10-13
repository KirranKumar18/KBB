import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, ScrollView, TouchableOpacity, TextInput, RefreshControl, Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSQLiteContext } from 'expo-sqlite';
import { useTheme } from '../theme/ThemeContext';
import { useAppStore } from '../store/useAppStore';
import { getSales, softDeleteSale } from '../database/queries/salesQueries';
import { getAllPreformTypes } from '../database/queries/preformTypeQueries';
import { SaleWithType, PreformType } from '../types';
import { formatDate } from '../utils/dateHelpers';
import { formatCurrency } from '../utils/formatCurrency';
import { EmptyState, ConfirmDialog } from '../components';

export default function SalesListScreen({ navigation }: any) {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { saleFilter, refreshKey, triggerRefresh } = useAppStore();

  const [sales, setSales] = useState<SaleWithType[]>([]);
  const [preformTypes, setPreformTypes] = useState<PreformType[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const loadSales = useCallback(async () => {
    try {
      const allTypes = await getAllPreformTypes(db);
      const bottleTypes = allTypes.filter(
        t => t.name.toLowerCase().includes('bottle') && !t.name.toLowerCase().startsWith('label')
      );
      setPreformTypes(bottleTypes);
      const data = await getSales(db, { ...saleFilter, searchText, preformTypeId: selectedTypeFilter }, 100, 0);
      setSales(data);
    } catch (err) {
      console.error('Load sales error:', err);
    }
  }, [db, saleFilter, searchText, selectedTypeFilter]);

  useEffect(() => { loadSales(); }, [loadSales, refreshKey]);

  const onRefresh = async () => { setRefreshing(true); await loadSales(); setRefreshing(false); };

  const handleDelete = async () => {
    if (deleteId === null) return;
    await softDeleteSale(db, deleteId);
    triggerRefresh();
    setDeleteId(null);
  };

  const renderItem = ({ item }: { item: SaleWithType }) => (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.borderLight }]}
      onPress={() => navigation.navigate('EditSale', { saleId: item.id })}
      activeOpacity={0.7}
    >
      <View style={styles.cardTop}>
        <View style={[styles.sizeBadge, { backgroundColor: colors.accentLight + '20' }]}>
          <Text style={[styles.sizeBadgeText, { color: colors.accent }]}>{item.preform_name}</Text>
        </View>
        <Text style={[styles.cardDate, { color: colors.textTertiary }]}>{formatDate(item.date)}</Text>
      </View>
      <View style={styles.cardMiddle}>
        <View style={styles.cardStat}>
          <Text style={[styles.cardStatLabel, { color: colors.textTertiary }]}>Qty</Text>
          <Text style={[styles.cardStatValue, { color: colors.text }]}>{item.quantity}</Text>
        </View>
        <View style={styles.cardStat}>
          <Text style={[styles.cardStatLabel, { color: colors.textTertiary }]}>Rate</Text>
          <Text style={[styles.cardStatValue, { color: colors.text }]}>{formatCurrency(item.rate)}</Text>
        </View>
        <View style={[styles.cardStat, { alignItems: 'flex-end' }]}>
          <Text style={[styles.cardStatLabel, { color: colors.textTertiary }]}>Total</Text>
          <Text style={[styles.cardStatValue, { color: colors.primary, fontWeight: '800' }]}>{formatCurrency(item.total)}</Text>
        </View>
      </View>
      {item.customer ? (
        <View style={styles.cardBottom}>
          <MaterialCommunityIcons name="account-outline" size={14} color={colors.textTertiary} />
          <Text style={[styles.cardCustomer, { color: colors.textSecondary }]}>{item.customer}</Text>
        </View>
      ) : null}
      <TouchableOpacity style={styles.deleteButton} onPress={() => setDeleteId(item.id)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
        <MaterialCommunityIcons name="trash-can-outline" size={18} color={colors.textTertiary} />
      </TouchableOpacity>
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.searchBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <MaterialCommunityIcons name="magnify" size={20} color={colors.textTertiary} />
        <TextInput style={[styles.searchInput, { color: colors.text }]} value={searchText} onChangeText={setSearchText} placeholder="Search by customer or notes..." placeholderTextColor={colors.textTertiary} />
        {searchText.length > 0 && (
          <TouchableOpacity onPress={() => setSearchText('')}>
            <MaterialCommunityIcons name="close-circle" size={18} color={colors.textTertiary} />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterScroll}
        style={styles.filterScrollView}
      >
        <TouchableOpacity style={[styles.filterChip, { backgroundColor: selectedTypeFilter === null ? colors.primary : colors.surfaceElevated, borderColor: selectedTypeFilter === null ? colors.primary : colors.border }]} onPress={() => setSelectedTypeFilter(null)}>
          <Text style={{ color: selectedTypeFilter === null ? '#FFF' : colors.text, fontSize: 13, fontWeight: '600' }}>All</Text>
        </TouchableOpacity>
        {preformTypes.map(type => (
          <TouchableOpacity key={type.id} style={[styles.filterChip, { backgroundColor: selectedTypeFilter === type.id ? colors.primary : colors.surfaceElevated, borderColor: selectedTypeFilter === type.id ? colors.primary : colors.border }]} onPress={() => setSelectedTypeFilter(type.id === selectedTypeFilter ? null : type.id)}>
            <Text style={{ color: selectedTypeFilter === type.id ? '#FFF' : colors.text, fontSize: 13, fontWeight: '600' }}>{type.name}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <FlatList
        data={sales}
        keyExtractor={item => String(item.id)}
        renderItem={renderItem}
        contentContainerStyle={sales.length === 0 ? styles.emptyContainer : styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
        ListEmptyComponent={
          <EmptyState icon="cart-outline" title="No sales yet" message="Tap the + button to log your first sale." actionLabel="Add Sale" onAction={() => navigation.navigate('AddSale')} />
        }
      />

      <TouchableOpacity style={[styles.fab, { backgroundColor: colors.primary }]} onPress={() => navigation.navigate('AddSale')} activeOpacity={0.85}>
        <MaterialCommunityIcons name="plus" size={28} color="#FFF" />
      </TouchableOpacity>

      <ConfirmDialog visible={deleteId !== null} title="Delete Sale" message="This sale will be soft-deleted for audit purposes." confirmLabel="Delete" destructive icon="trash-can-outline" onConfirm={handleDelete} onCancel={() => setDeleteId(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  searchBar: { flexDirection: 'row', alignItems: 'center', margin: 16, marginBottom: 8, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, borderWidth: 1, gap: 10 },
  searchInput: { flex: 1, fontSize: 15 },
  filterScrollView: { maxHeight: 46, marginBottom: 8 },
  filterScroll: { paddingHorizontal: 16, gap: 8, alignItems: 'center' },
  filterChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  listContent: { padding: 16, paddingTop: 8, paddingBottom: 100 },
  emptyContainer: { flexGrow: 1 },
  card: { borderRadius: 14, padding: 16, marginBottom: 10, borderWidth: 1, ...Platform.select({ android: { elevation: 1 }, ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4 } }) },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sizeBadge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20 },
  sizeBadgeText: { fontSize: 13, fontWeight: '700' },
  cardDate: { fontSize: 13, fontWeight: '500' },
  cardMiddle: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  cardStat: {},
  cardStatLabel: { fontSize: 11, fontWeight: '500', marginBottom: 2 },
  cardStatValue: { fontSize: 16, fontWeight: '600' },
  cardBottom: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  cardCustomer: { fontSize: 13, fontWeight: '500' },
  deleteButton: { position: 'absolute', bottom: 14, right: 14 },
  fab: { position: 'absolute', bottom: 24, right: 20, width: 56, height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center', ...Platform.select({ android: { elevation: 6 }, ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.2, shadowRadius: 6 } }) },
});
