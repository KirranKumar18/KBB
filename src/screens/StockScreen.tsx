import React, { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { getCaseProductConfig } from '../constants/cases';
import { useTheme } from '../theme';
import { useAuthStore } from '../store/useAuthStore';
import { useOverview } from './useOverview';

export default function StockScreen({ navigation }: any) {
  const { colors } = useTheme();
  const { stock, state, refresh } = useOverview();
  const boss = useAuthStore(state => state.isBoss());
  const [query, setQuery] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const items = stock.filter(row => !getCaseProductConfig(row.preform_name) && row.preform_name.toLowerCase().includes(query.trim().toLowerCase()) && (!lowOnly || row.current_stock <= row.low_stock_threshold));
  return <FlatList data={state === 'error' ? [] : items} keyExtractor={row => String(row.preform_type_id)} refreshing={state === 'refreshing'} onRefresh={refresh} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={s.page}
    ListHeaderComponent={<View style={{ gap: 14, marginBottom: 18 }}>
      <View style={[s.search, { backgroundColor: colors.card }]}><Icon name="magnify" size={22} color={colors.textSecondary} /><TextInput accessibilityLabel="Search stock" value={query} onChangeText={setQuery} placeholder="Search stock" placeholderTextColor={colors.textTertiary} style={{ flex: 1, minWidth: 0, minHeight: 50, fontSize: 16, color: colors.text }} /></View>
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: lowOnly }} onPress={() => setLowOnly(value => !value)} style={{ minHeight: 44, flexDirection: 'row', gap: 9, alignItems: 'center' }}><Icon name={lowOnly ? 'checkbox-marked' : 'checkbox-blank-outline'} size={22} color={lowOnly ? colors.primary : colors.textSecondary} /><Text style={{ color: colors.textSecondary, fontSize: 14 }}>Only items needing attention</Text></Pressable>
    </View>}
    ListFooterComponent={state === 'error' ? <Pressable accessibilityRole="button" onPress={refresh} style={s.action}><Text style={{ color: colors.text }}>Try again</Text></Pressable> : undefined}
    ListEmptyComponent={state === 'loading' ? <ActivityIndicator accessibilityLabel="Loading stock" color={colors.primary} /> : <View style={{ paddingVertical: 32, alignItems: 'center', gap: 12 }}><Icon name="package-variant" size={32} color={colors.textTertiary} /><Text style={{ color: colors.textSecondary, textAlign: 'center', lineHeight: 22 }}>{state === 'error' ? 'Couldn’t load stock.' : query || lowOnly ? 'No items match these filters.' : 'No items in this group.'}</Text></View>}
    renderItem={({ item }) => {
      const qty = item.current_stock;
      const attention = qty <= item.low_stock_threshold;
      const tone = qty <= 0 ? colors.error : colors.warning;
      return <View style={[s.card, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ color: colors.text, fontSize: 16, fontWeight: '600' }}>{item.preform_name}</Text>
          <Text selectable style={{ color: colors.textSecondary }}>{qty.toLocaleString('en-IN')} {item.unit_label === 'Nos' ? 'pieces' : item.unit_label}</Text>
          {attention && <Text style={{ color: tone, fontSize: 12 }}>{qty <= 0 ? 'Out of stock' : 'Low stock'}</Text>}
        </View>
        {boss && <Pressable accessibilityRole="button" accessibilityLabel={'Add purchase for ' + item.preform_name}
          onPress={() => navigation.navigate('AddPurchase', { preformTypeId: item.preform_type_id, materialName: item.preform_name })}
          style={[s.action, { backgroundColor: colors.accentLight }]}>
          <Icon name="plus" size={20} color={colors.accent} />
        </Pressable>}
      </View>;
    }} />;
}
const s = StyleSheet.create({
  page: { padding: 16, paddingBottom: 24, width: '100%', maxWidth: 600, alignSelf: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, borderRadius: 14 },
  card: { padding: 14, borderRadius: 12, gap: 12, marginBottom: 6, borderWidth: 1, flexDirection: 'row', alignItems: 'center' },
  action: { borderRadius: 10, minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});
