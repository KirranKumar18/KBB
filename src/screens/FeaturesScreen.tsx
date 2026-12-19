import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { availableGroups, type FeatureName } from '../navigation/features';
import { useAuthStore } from '../store/useAuthStore';
import { useTheme } from '../theme';

const sections: { title: string; routes: FeatureName[] }[] = [
  { title: 'Records', routes: ['PurchaseList', 'Collections', 'Reports'] },
  { title: 'Inventory', routes: ['Materials', 'InventoryPlanning', 'StockAdjustment'] },
  { title: 'Workspace', routes: ['Settings'] },
];

export default function FeaturesScreen({ navigation }: any) {
  const { colors } = useTheme();
  const boss = useAuthStore(state => state.isBoss());
  const items = availableGroups(boss).flatMap(group => group.items);
  return <ScrollView contentContainerStyle={{ padding: 16, gap: 24, width: '100%', maxWidth: 680, alignSelf: 'center' }}>
    {sections.map(section => <View key={section.title} style={{ gap: 9 }}>
      <Text accessibilityRole="header" style={{ color: colors.textSecondary, fontSize: 14, fontWeight: '600' }}>{section.title}</Text>
      <View style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderLight, borderRadius: 14, paddingHorizontal: 16 }}>
        {section.routes.map(name => items.find(item => item.name === name)).filter(item => !!item).map((item, index) =>
          <Pressable key={item.name} accessibilityRole="button" accessibilityLabel={item.title} onPress={() => navigation.navigate(item.name)}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52, paddingVertical: 10, borderTopWidth: index ? 1 : 0, borderColor: colors.borderLight, opacity: pressed ? 0.7 : 1 })}>
            <Icon name={item.icon} size={21} color={colors.textSecondary} />
            <Text style={{ color: colors.text, flex: 1, fontSize: 16 }}>{item.title}</Text>
            <Icon name="chevron-right" size={19} color={colors.textTertiary} />
          </Pressable>)}
      </View>
    </View>)}
  </ScrollView>;
}
