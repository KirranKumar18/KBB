import React, { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View, type ListRenderItem } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useTheme } from '../theme';
import { MobileChoice } from './mobile-form';

export default function MobileRecordList<T extends { id: number }>({ data, renderItem, search, onSearch, types, selectedId, onSelect, onAdd, action, refreshing, onRefresh, status }: {
  data: T[]; renderItem: ListRenderItem<T>; search: string; onSearch: (value: string) => void;
  types: { id: number; name: string }[]; selectedId: number | null; onSelect: (id: number | null) => void;
  onAdd: () => void; action: string; refreshing: boolean; onRefresh: () => void;
  status: 'loading' | 'ready' | 'error';
}) {
  const { colors } = useTheme();
  const [filters, setFilters] = useState(false);
  return <FlatList data={data} renderItem={renderItem} keyExtractor={item => String(item.id)} refreshing={refreshing} onRefresh={onRefresh}
    keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={s.page}
    ListHeaderComponent={<View style={{ gap: 14, marginBottom: 18 }}>
      {status === 'error' && <Pressable accessibilityRole="button" onPress={onRefresh} style={{ paddingVertical: 12 }}><Text style={{ color: colors.error }}>Couldn’t refresh records. Tap to retry.</Text></Pressable>}
      <Pressable accessibilityRole="button" onPress={onAdd} style={[s.add, { backgroundColor: colors.primary }]}><Icon name="plus" size={22} color="#FFF" /><Text style={{ color: '#FFF', fontSize: 16, fontWeight: '700' }}>{action}</Text></Pressable>
      <View style={s.searchRow}><View style={[s.search, { backgroundColor: colors.card }]}><Icon name="magnify" size={21} color={colors.textSecondary} /><TextInput accessibilityLabel="Search records" placeholder="Search records" placeholderTextColor={colors.textTertiary} style={{ color: colors.text, flex: 1, minWidth: 0, minHeight: 50, fontSize: 16 }} value={search} onChangeText={onSearch} /></View><Pressable accessibilityRole="button" accessibilityLabel="Filter by item" accessibilityState={{ expanded: filters }} onPress={() => setFilters(value => !value)} style={[s.filter, { backgroundColor: filters || selectedId ? colors.primary : colors.card }]}><Icon name="tune-variant" size={22} color={filters || selectedId ? '#FFF' : colors.textSecondary} /></Pressable></View>
      {!!selectedId && !filters && <Pressable accessibilityRole="button" onPress={() => onSelect(null)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }}><Text style={{ color: colors.primary, flexShrink: 1 }}>{types.find(type => type.id === selectedId)?.name} · Clear filter</Text><Icon name="close" size={17} color={colors.primary} /></Pressable>}
      {filters && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><MobileChoice label="All items" selected={selectedId === null} onPress={() => onSelect(null)} />{types.map(type => <MobileChoice key={type.id} label={type.name} selected={type.id === selectedId} onPress={() => { onSelect(type.id); setFilters(false); }} />)}</View>}
    </View>}
    ListEmptyComponent={status === 'loading' ? <ActivityIndicator accessibilityLabel="Loading records" color={colors.primary} /> : status === 'error' ? undefined : <View style={{ alignItems: 'center', paddingVertical: 36, gap: 12 }}><Icon name="receipt-text-outline" size={34} color={colors.textTertiary} /><Text style={{ color: colors.text, fontWeight: '600', fontSize: 17 }}>{search || selectedId ? 'No matching records' : 'No records yet'}</Text><Text style={{ color: colors.textSecondary, textAlign: 'center', lineHeight: 21 }}>{search || selectedId ? 'Try another search or clear the filter.' : 'Your entries will appear here.'}</Text></View>} />;
}
const s = StyleSheet.create({
  page: { padding: 16, paddingBottom: 24, width: '100%', maxWidth: 600, alignSelf: 'center' },
  add: { flexDirection: 'row', gap: 9, alignItems: 'center', justifyContent: 'center', minHeight: 52, borderRadius: 14, padding: 12 },
  searchRow: { flexDirection: 'row', gap: 10 },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9, borderRadius: 14, paddingHorizontal: 12 },
  filter: { width: 50, minHeight: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
