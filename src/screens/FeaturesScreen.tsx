import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { availableGroups } from '../navigation/features';
import { useAuthStore } from '../store/useAuthStore';
import { useTheme } from '../theme';

export default function FeaturesScreen({ navigation }: any) {
  const { colors } = useTheme();
  const boss = useAuthStore(state => state.isBoss());
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(['Daily work']);
  const groups = availableGroups(boss).map(group => ({ ...group, items: group.items.filter(item => item.title.toLowerCase().includes(query.trim().toLowerCase())) })).filter(group => group.items.length);
  return <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={s.page}>
    <View style={[s.search, { backgroundColor: colors.card, borderColor: colors.borderLight }]}><Icon name="magnify" size={22} color={colors.textSecondary} /><TextInput accessibilityLabel="Find a feature" placeholder="Find a feature" placeholderTextColor={colors.textTertiary} value={query} onChangeText={setQuery} style={{ flex: 1, minWidth: 0, fontSize: 16, minHeight: 48, color: colors.text }} />{!!query && <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setQuery('')} style={s.clear}><Icon name="close-circle" size={19} color={colors.textSecondary} /></Pressable>}</View>
    {groups.map(group => {
      const open = !!query.trim() || expanded.includes(group.title);
      return <View key={group.title} style={{ gap: 10 }}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setExpanded(previous => previous.includes(group.title) ? previous.filter(value => value !== group.title) : [...previous, group.title])} style={s.groupHeading}><Text style={{ color: colors.text, fontSize: 17, fontWeight: '700' }}>{group.title}</Text><Icon name={open ? 'chevron-up' : 'chevron-down'} size={22} color={colors.textSecondary} /></Pressable>
        {open && <View style={group.title === 'Daily work' ? s.tiles : [s.rows, { backgroundColor: colors.card }]}>
          {group.items.map(item => <Pressable key={item.name} accessibilityRole="button" onPress={() => navigation.navigate(item.name)} style={({ pressed }) => [group.title === 'Daily work' ? s.tile : s.row, { backgroundColor: colors.card, opacity: pressed ? 0.65 : 1 }]}>
            <View style={[s.icon, { backgroundColor: colors.primary + '10' }]}><Icon name={item.icon} size={24} color={colors.primary} /></View>
            <Text style={{ flexShrink: 1, flex: group.title === 'Daily work' ? undefined : 1, color: colors.text, fontSize: 15, fontWeight: '600', lineHeight: 21 }}>{item.title}</Text>
            {group.title !== 'Daily work' && <Icon name="chevron-right" size={20} color={colors.textTertiary} />}
          </Pressable>)}
        </View>}
      </View>;
    })}
    {!groups.length && <Text style={{ color: colors.textSecondary, paddingVertical: 24 }}>No matching features. Try another name.</Text>}
  </ScrollView>;
}
const s = StyleSheet.create({
  page: { padding: 16, paddingBottom: 28, gap: 12, width: '100%', maxWidth: 600, alignSelf: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, paddingLeft: 14 },
  clear: { minHeight: 48, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  groupHeading: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { flexGrow: 1, flexBasis: '44%', padding: 18, minHeight: 118, borderRadius: 18, gap: 14 },
  rows: { borderRadius: 18, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, minHeight: 68 },
  icon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
});
