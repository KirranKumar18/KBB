import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { Text, View, StyleSheet } from 'react-native';
import { CASE_PRODUCTS, getCaseProductConfig } from '../constants/cases';
import type { StockBalance } from '../screens/useOverview';

const sizes = [...CASE_PRODUCTS].sort((a, b) => b.bottlesPerCase - a.bottlesPerCase);
const number = (value: number) => value.toLocaleString('en-IN');

export default function StockAtAGlance({ stock }: { stock: StockBalance[] }) {
  return <View style={s.board}>
    <View style={s.head}>
      <Text style={[s.caption, s.size]}>Size</Text>
      <Text style={[s.caption, s.column]}>Bottles</Text>
      <Text style={[s.caption, s.column]}>Full cases</Text>
    </View>
    {sizes.map((product, index) => {
      const row = stock.find(item => getCaseProductConfig(item.preform_name)?.key === product.key);
      const bottles = row?.current_stock ?? 0;
      const cases = Math.floor(Math.max(0, bottles) / product.bottlesPerCase);
      const size = product.volumeLabel.replace('Ltr', 'L');
      return <View key={product.key} style={s.row} accessible accessibilityLabel={size + ', ' + number(bottles) + ' bottles, ' + number(cases) + ' full cases'}>
        <View style={[s.size, s.identity]}>
          <View style={s.glyph}><Icon name="bottle-soda-classic-outline" size={21 + index * 2} color="#A5E6C6" /></View>
          <Text style={s.volume}>{size}</Text>
        </View>
        <Text selectable style={[s.column, s.count]}>{number(bottles)}</Text>
        <Text selectable style={[s.column, s.cases]}>{number(cases)}</Text>
      </View>;
    })}
  </View>;
}
const s = StyleSheet.create({
  board: { backgroundColor: '#173F39', borderRadius: 20, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 5 },
  head: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  caption: { color: '#BBDCCD', fontSize: 13, fontWeight: '500' },
  size: { flex: 1.3 }, column: { flex: 1, minWidth: 0, textAlign: 'right', fontVariant: ['tabular-nums'] },
  row: { minHeight: 55, paddingVertical: 9, gap: 4, borderTopWidth: 1, borderColor: '#365C51', flexDirection: 'row', alignItems: 'center' },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  glyph: { width: 23, alignItems: 'center' },
  volume: { flexShrink: 1, color: '#F1FAF4', fontSize: 16, fontWeight: '600' },
  count: { color: 'white', fontFamily: 'Manrope_700Bold', fontSize: 23, letterSpacing: -0.7 },
  cases: { color: '#D2EBDA', fontSize: 17, fontWeight: '500' },
});
