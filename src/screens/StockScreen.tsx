import React, { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { getCaseProductConfig } from '../constants/cases';
import { useTheme } from '../theme';
import { useAuthStore } from '../store/useAuthStore';
import AnimatedNumber from '../components/AnimatedNumber';
import { useOverview } from './useOverview';

export default function StockScreen({ route, navigation }: any) {
  const { colors } = useTheme();
  const { stock, state, refresh } = useOverview('stock');
  const products = route.name === 'Products';
  const boss = useAuthStore(state => state.isBoss());
  const [query, setQuery] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const items = stock.filter(row => Boolean(getCaseProductConfig(row.preform_name)) === products && row.preform_name.toLowerCase().includes(query.trim().toLowerCase()) && (!lowOnly || row.current_stock <= row.low_stock_threshold));
  return <FlatList data={state === 'error' ? [] : items} keyExtractor={row => String(row.preform_type_id)} refreshing={state === 'refreshing'} onRefresh={refresh} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={s.page}
    ListHeaderComponent={<View style={{ gap: 14, marginBottom: 18 }}>
      <View style={[s.switcher, { backgroundColor: colors.card }]}>{[['Products','Finished bottles'],['Materials','Raw materials']].map(([name, label]) => <Pressable key={name} accessibilityRole="button" accessibilityState={{ selected: route.name === name }} onPress={() => navigation.replace(name)} style={[s.tab, { backgroundColor: route.name === name ? colors.primary : 'transparent' }]}><Text style={{ color: route.name === name ? '#FFF' : colors.textSecondary, fontWeight: '600', fontSize: 14 }}>{label}</Text></Pressable>)}</View>
      <View style={[s.search, { backgroundColor: colors.card }]}><Icon name="magnify" size={22} color={colors.textSecondary} /><TextInput accessibilityLabel="Search stock" value={query} onChangeText={setQuery} placeholder="Search stock" placeholderTextColor={colors.textTertiary} style={{ flex: 1, minWidth: 0, minHeight: 50, fontSize: 16, color: colors.text }} /></View>
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: lowOnly }} onPress={() => setLowOnly(value => !value)} style={{ minHeight: 44, flexDirection: 'row', gap: 9, alignItems: 'center' }}><Icon name={lowOnly ? 'checkbox-marked' : 'checkbox-blank-outline'} size={22} color={lowOnly ? colors.primary : colors.textSecondary} /><Text style={{ color: colors.textSecondary, fontSize: 14 }}>Only items needing attention</Text></Pressable>
    </View>}
    ListEmptyComponent={state === 'loading' ? <ActivityIndicator accessibilityLabel="Loading stock" color={colors.primary} /> : <View style={{ paddingVertical: 32, alignItems: 'center', gap: 12 }}><Icon name="package-variant" size={32} color={colors.textTertiary} /><Text style={{ color: colors.textSecondary, textAlign: 'center', lineHeight: 22 }}>{state === 'error' ? 'Couldn’t load stock. Pull down to retry.' : query || lowOnly ? 'No items match these filters.' : 'No items in this group.'}</Text></View>}
    renderItem={({ item }) => {
      const product = getCaseProductConfig(item.preform_name);
      const qty = item.current_stock;
      const attention = qty <= item.low_stock_threshold;
      const tone = qty <= 0 ? colors.error : colors.warning;
      return <View style={[s.card, { backgroundColor: colors.card }]}>
        <View style={s.line}><Text style={{ color: colors.text, fontSize: 17, fontWeight: '600', flex: 1 }}>{product?.displayName ?? item.preform_name}</Text>{attention && <Text style={{ color: tone, fontSize: 12, fontWeight: '600' }}>{qty <= 0 ? 'Out of stock' : 'Low stock'}</Text>}</View>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 7 }}><AnimatedNumber value={product && qty >= 0 ? Math.floor(qty / product.bottlesPerCase) : qty} style={{ color: colors.text, fontSize: 28, fontWeight: '700' }} /><Text style={{ color: colors.textSecondary, fontSize: 14 }}>{product && qty >= 0 ? 'cases' : product ? 'bottles' : item.unit_label}</Text></View>
        {product && <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{qty.toLocaleString('en-IN')} bottles total · {product.bottlesPerCase} per case</Text>}
        {(product || boss) && <Pressable accessibilityRole="button" onPress={() => product ? navigation.navigate('AddCase', { initialProductKey: product.key }) : navigation.navigate('AddPurchase', { preformTypeId: item.preform_type_id, materialName: item.preform_name })} style={[s.action, { borderColor: colors.borderLight }]}><Text style={{ color: colors.primary, fontWeight: '600' }}>{product ? 'Convert to cases' : 'Add purchase'}</Text><Icon name={product ? 'swap-horizontal' : 'plus'} size={20} color={colors.primary} /></Pressable>}
      </View>;
    }} />;
}
const s = StyleSheet.create({
  page: { padding: 16, paddingBottom: 24, width: '100%', maxWidth: 600, alignSelf: 'center' },
  switcher: { flexDirection: 'row', borderRadius: 14, padding: 4, gap: 4 },
  tab: { flex: 1, minHeight: 48, padding: 10, justifyContent: 'center', alignItems: 'center', borderRadius: 11 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, borderRadius: 14 },
  card: { padding: 18, borderRadius: 18, gap: 12, marginBottom: 12 },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  action: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
