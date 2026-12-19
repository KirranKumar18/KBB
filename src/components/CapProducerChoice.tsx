import { Text, View } from 'react-native';
import { CAP_SUPPLIERS } from '../constants/capSuppliers';
import { MobileChoice } from './mobile-form';
import { useTheme } from '../theme';

export default function CapProducerChoice({ selected, onSelect }: { selected: number; onSelect: (index: number) => void }) {
  const { colors } = useTheme();
  return <View style={{ gap: 10, marginVertical: 12 }}>
    <Text style={{ color: colors.text, fontWeight: '600' }}>Cap producer</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {CAP_SUPPLIERS.map((supplier, index) => <MobileChoice key={supplier.name} label={`${supplier.name} · ${supplier.piecesPerBox.toLocaleString('en-IN')} pieces / box`} selected={selected === index} onPress={() => onSelect(index)} />)}
    </View>
    <Text style={{ color: colors.textSecondary }}>Enter boxes and price per box. Stock is tracked in pieces.</Text>
  </View>;
}
