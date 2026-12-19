import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useTheme } from '../theme';

import { destinations } from '../navigation/destinations';

export default function MobileDock({ navigation, route }: any) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return <View accessibilityRole="tablist" style={[s.dock, { paddingBottom: Math.max(insets.bottom, 8), backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
    {destinations.map(link => {
      const selected = route.name === link.name;
      return <Pressable key={link.name} accessibilityRole="tab" accessibilityLabel={link.label} accessibilityState={{ selected }}
        onPress={() => {
          if (selected) return;
          navigation.reset(link.name === 'Dashboard' ? { index: 0, routes: [{ name: 'Dashboard' }] } : { index: 1, routes: [{ name: 'Dashboard' }, { name: link.name }] });
        }} style={({ pressed }) => [s.item, { opacity: pressed ? 0.6 : 1 }]}>
        <View style={[s.icon, { backgroundColor: selected ? colors.accentLight : 'transparent' }]}><Icon name={link.icon} size={23} color={selected ? colors.primary : colors.textSecondary} /></View>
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
