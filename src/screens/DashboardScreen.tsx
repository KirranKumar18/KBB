import React from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useTheme } from '../theme';
import Brand from '../components/Brand';
import AnimatedNumber from '../components/AnimatedNumber';
import ProductionReminders from '../components/ProductionReminders';
import { getCaseProductConfig } from '../constants/cases';
import { useOverview } from './useOverview';

export default function DashboardScreen({ navigation }: any) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { stock, state, refresh } = useOverview('stock');
  const cases = stock.reduce((sum, row) => {
    const product = getCaseProductConfig(row.preform_name);
    return sum + (product ? Math.floor(Math.max(0, row.current_stock) / product.bottlesPerCase) : 0);
  }, 0);
  const low = stock.filter(row => row.current_stock <= row.low_stock_threshold).length;
  return <View style={{ flex: 1, backgroundColor: colors.background }}>
    <View style={[s.header, { paddingTop: insets.top + 14 }]}><View style={{ flex: 1, minWidth: 0 }}><Brand /></View><Pressable accessibilityRole="button" accessibilityLabel="Open settings" onPress={() => navigation.navigate('Settings')} style={[s.settings, { backgroundColor: colors.card }]}><Icon name="account-circle-outline" size={27} color={colors.primary} /></Pressable></View>
    <ScrollView contentContainerStyle={s.page} refreshControl={<RefreshControl refreshing={state === 'refreshing'} onRefresh={refresh} />}>
      <View style={s.intro}><View style={{ flex: 1 }}><Text style={{ color: colors.text, fontSize: 27, fontWeight: '700' }}>Today</Text><Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 5 }}>{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}</Text></View><Pressable accessibilityRole="button" onPress={() => navigation.navigate('Features')} style={[s.features, { backgroundColor: colors.card, borderColor: colors.borderLight }]}><Icon name="view-grid-outline" size={19} color={colors.primary} /><Text style={{ color: colors.primary, fontWeight: '600', fontSize: 13 }}>All features</Text></Pressable></View>
      <Pressable accessibilityRole="button" accessibilityLabel="Open finished stock" onPress={() => navigation.navigate('Products')} style={[s.stock, { backgroundColor: colors.card }]}>
        <View style={[s.stockIcon, { backgroundColor: colors.accentLight }]}><Icon name="package-variant-closed" size={25} color={colors.accent} /></View>
        <View style={{ flex: 1, gap: 5 }}><Text style={{ color: colors.text, fontSize: 15, fontWeight: '600' }}>Finished stock</Text><Text style={{ color: colors.textSecondary, fontSize: 12 }}>Full cases available</Text></View>
        {state === 'loading' ? <ActivityIndicator color={colors.primary} /> : state === 'error' ? <Icon name="alert-circle-outline" size={23} color={colors.warning} /> : <AnimatedNumber value={cases} style={{ color: colors.text, fontSize: 28, fontWeight: '700' }} />}
      </Pressable>
      {state === 'error' && <Pressable accessibilityRole="button" onPress={refresh} style={{ padding: 12 }}><Text style={{ color: colors.error }}>Couldn’t refresh stock. Tap to retry.</Text></Pressable>}
      <View style={[s.reminders, { backgroundColor: colors.card }]}><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}><Text style={{ color: colors.text, fontSize: 19, fontWeight: '700', flexShrink: 1 }}>Reminders and alerts</Text><Icon name="bell-outline" size={22} color={colors.textSecondary} /></View><ProductionReminders navigation={navigation} lowStock={state === 'ready' ? low : 0} /></View>
    </ScrollView>
  </View>;
}
const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingBottom: 18 },
  settings: { minWidth: 46, minHeight: 46, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  page: { padding: 16, paddingTop: 8, paddingBottom: 28, gap: 20, width: '100%', maxWidth: 600, alignSelf: 'center' },
  intro: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  features: { minHeight: 46, borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 7 },
  stock: { padding: 18, borderRadius: 18, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12 },
  stockIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  reminders: { padding: 20, borderRadius: 20, gap: 16 },
});
