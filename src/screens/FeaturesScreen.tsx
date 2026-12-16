import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { availableGroups } from '../navigation/features';
import { useAuthStore } from '../store/useAuthStore';
import { layout, subheading, useTheme } from '../theme';

export default function FeaturesScreen({ navigation }: any) {
  const { colors, isDark } = useTheme();
  const boss = useAuthStore(state => state.isBoss());
  return (
    <ScrollView contentContainerStyle={styles.page}>
      {availableGroups(boss).map(group => (
        <View key={group.title}>
          <Text accessibilityRole="header" style={[styles.section, { color: colors.textSecondary }]}>{group.title}</Text>
          <View style={{ backgroundColor: colors.card, borderRadius: layout.cardRadius, overflow: 'hidden' }}>
            {group.items.map((item, index) => (
              <Pressable key={item.name} accessibilityRole="button" onPress={() => navigation.navigate(item.name)}
                style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.borderLight }]}>
                <Icon name={item.icon} size={23} color={isDark ? colors.primaryLight : colors.primary} />
                <View style={[styles.line, { borderTopWidth: index ? StyleSheet.hairlineWidth : 0, borderColor: colors.border }]}>
                  <Text style={[styles.label, { color: colors.text }]}>{item.title}</Text>
                  <Icon name="chevron-right" size={20} color={colors.textTertiary} />
                </View>
              </Pressable>
            ))}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { width: '100%', maxWidth: layout.contentWidth, alignSelf: 'center', padding: 16, gap: 24, paddingBottom: 36 },
  section: { ...subheading, fontSize: 15, marginBottom: 9, marginLeft: 4 },
  row: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, gap: 14 },
  line: { flex: 1, minHeight: 55, paddingVertical: 12, paddingRight: 14, flexDirection: 'row', alignItems: 'center' },
  label: { flex: 1, fontSize: 16, fontWeight: '500' },
});
