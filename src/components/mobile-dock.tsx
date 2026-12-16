import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useTheme } from '../theme';

export const mobileDockRoutes = new Set(['Dashboard', 'Features', 'Products', 'Materials', 'SalesList', 'PurchaseList']);

export default function MobileDock({ navigation, route }: any) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const links = [
    { name: 'Dashboard', label: 'Home', icon: 'home-outline' as const },
    { name: 'Products', label: 'Stock', icon: 'package-variant-closed' as const },
    { name: 'SalesList', label: 'Sales', icon: 'receipt-text-outline' as const },
    { name: 'AddCase', label: 'Convert', icon: 'swap-horizontal' as const },
    { name: 'Features', label: 'More', icon: 'view-grid-outline' as const },
  ];
  return <View accessibilityRole="tablist" style={[s.dock, { paddingBottom: Math.max(insets.bottom, 8), backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
    {links.map(link => {
      const selected = route.name === link.name || (link.name === 'Products' && route.name === 'Materials');
      return <Pressable key={link.name} accessibilityRole="tab" accessibilityLabel={link.name === 'Features' ? 'All features' : link.label} accessibilityState={{ selected }}
        onPress={() => {
          if (selected) return;
          if (link.name === 'AddCase') navigation.navigate('AddCase');
          else navigation.reset(link.name === 'Dashboard' ? { index: 0, routes: [{ name: 'Dashboard' }] } : { index: 1, routes: [{ name: 'Dashboard' }, { name: link.name }] });
        }} style={({ pressed }) => [s.item, { opacity: pressed ? 0.6 : 1 }]}>
        <View style={[s.icon, { backgroundColor: selected ? colors.primary + '12' : 'transparent' }]}><Icon name={link.icon} size={23} color={selected ? colors.primary : colors.textSecondary} /></View>
        <Text style={{ fontSize: 11, color: selected ? colors.primary : colors.textSecondary, fontWeight: selected ? '700' : '500', textAlign: 'center' }}>{link.label}</Text>
      </Pressable>;
    })}
  </View>;
}
const s = StyleSheet.create({
  dock: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8, paddingHorizontal: 8 },
  item: { flex: 1, minHeight: 54, alignItems: 'center', gap: 3, paddingHorizontal: 2 },
  icon: { width: 50, maxWidth: '100%', height: 30, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
