import { useAuthStore } from '../store/useAuthStore';
import AnimatedNumber from '../components/AnimatedNumber';
import React from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { getCaseProductConfig } from '../constants/cases';
import { layout, subheading, useTheme } from '../theme';
import { useOverview } from './useOverview';

export default function StockScreen({ route, navigation }: any) {
  const { colors } = useTheme();
  const { stock, state, refresh } = useOverview('stock');
  const products = route.name === 'Products';
  const boss = useAuthStore(state => state.isBoss());
  const items = stock.filter(row => Boolean(getCaseProductConfig(row.preform_name)) === products);
  return (
    <FlatList
      data={state === 'error' ? [] : items}
      keyExtractor={row => String(row.preform_type_id)}
      refreshing={state === 'refreshing'}
      onRefresh={refresh}
      contentContainerStyle={styles.page}
      ListEmptyComponent={state === 'loading' ? <ActivityIndicator color={colors.primary} /> :
        <Text style={{ color: colors.textSecondary }}>{state === 'error' ? 'Couldn’t load stock. Pull down to retry.' : 'No items in this group.'}</Text>}
      renderItem={({ item }) => {
        const product = getCaseProductConfig(item.preform_name);
        const qty = item.current_stock;
        const cases = product ? Math.floor(qty / product.bottlesPerCase) : 0;
        const loose = product ? qty % product.bottlesPerCase : 0;
        const status = qty <= 0 ? colors.error : qty <= item.low_stock_threshold ? colors.warning : colors.text;
        return (
          <View style={[styles.row, { backgroundColor: colors.card }]}>
            <View style={styles.line}>
              <Text style={[styles.name, { color: colors.text }]}>{product?.displayName ?? item.preform_name}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
                <AnimatedNumber style={[styles.qty, { color: status }]} value={product && qty >= 0 ? cases : qty} />
                <Text style={{ color: status }}>{product && qty >= 0 ? 'cases' : product ? 'bottles' : item.unit_label || 'units'}</Text>
              </View>
            </View>
            {qty <= item.low_stock_threshold && <Text style={{ color: status }}>{qty <= 0 ? 'Out of stock' : 'Low stock'}</Text>}
            {!product && boss && <Pressable accessibilityRole="button" style={[styles.action, { borderColor: colors.borderLight }]} onPress={() => navigation.navigate('AddPurchase', { preformTypeId: item.preform_type_id, materialName: item.preform_name })}><Text style={{ color: colors.primary, fontWeight: '600' }}>Add purchase</Text><Icon name="plus" size={19} color={colors.primary} /></Pressable>}
            {product && <>
              <Text style={{ color: colors.textSecondary }}>
                {qty.toLocaleString('en-IN')} bottles · {product.bottlesPerCase} per case{loose > 0 ? ' · ' + loose + ' loose' : ''}
              </Text>
              <Pressable accessibilityRole="button" accessibilityLabel={'Convert to ' + product.volumeLabel + ' cases'}
                style={[styles.action, { borderColor: colors.borderLight }]}
                onPress={() => navigation.navigate('AddCase', { initialProductKey: product.key })}>
                <Text style={{ color: colors.text, fontWeight: '600' }}>Convert to cases</Text>
                <Icon name="arrow-right" size={19} color={colors.textSecondary} />
              </Pressable>
            </>}
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  page: { width: '100%', maxWidth: layout.contentWidth, alignSelf: 'center', padding: 16, gap: 10 },
  row: { borderRadius: 14, padding: 16, gap: 8 },
  line: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  name: { ...subheading, fontSize: 16, flexShrink: 1 },
  qty: { ...subheading, fontSize: 18 },
  action: { minHeight: 48, borderTopWidth: 1, marginTop: 4, marginBottom: -8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
