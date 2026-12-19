import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import StockAtAGlance from '../components/StockAtAGlance';
import ProductionReminders from '../components/ProductionReminders';
import { useTheme } from '../theme';
import { useAuthStore } from '../store/useAuthStore';
import { useOverview } from './useOverview';

export default function DashboardScreen({ navigation }: any) {
  const { colors, isDark } = useTheme();
  const { stock, state, refresh } = useOverview();
  const boss = useAuthStore(state => state.isBoss());
  const wide = useWindowDimensions().width >= 1050;
  const actions = [
    { label: 'Add sale', route: 'AddSale', icon: 'receipt-text-plus-outline' },
    ...(boss ? [{ label: 'Add purchase', route: 'AddPurchase', icon: 'package-down' }] : []),
    { label: 'Raw materials', route: 'Materials', icon: 'package-variant-closed' },
  ] as const;
  return <ScrollView contentContainerStyle={s.page}>
    <View style={s.heading}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.textSecondary, fontSize: 14 }}>{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}</Text>
        <Text accessibilityRole="header" style={[s.title, { color: colors.text }]}>Bottle stock</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Refresh stock" disabled={state === 'refreshing'} onPress={refresh} style={s.refresh}>
        {state === 'refreshing' ? <ActivityIndicator color={colors.text} /> : <Icon name="refresh" size={22} color={colors.textSecondary} />}
      </Pressable>
    </View>
    <View style={[s.layout, wide && { flexDirection: 'row' }]}>
      <View style={wide && { flex: 1.5 }}>
        {state === 'error' ? <Pressable accessibilityRole="button" onPress={refresh} style={s.feedback}><Text style={{ color: colors.error }}>Couldn’t load stock. Tap to retry.</Text></Pressable>
          : state === 'loading' ? <ActivityIndicator accessibilityLabel="Loading bottle stock" color={colors.primary} style={s.feedback} />
          : <StockAtAGlance stock={stock} />}
        <Pressable accessibilityRole="button" accessibilityLabel="Open planning" onPress={() => navigation.navigate('ProductionPlan')}
          style={({ pressed }) => [s.plan, { backgroundColor: colors.accentLight, opacity: pressed ? 0.8 : 1 }]}>
          <Icon name="calendar-month-outline" size={24} color={colors.accent} />
          <Text style={{ flex: 1, color: colors.text, fontSize: 17, fontWeight: '700' }}>Planning</Text>
          <Icon name="arrow-right" size={21} color={colors.accent} />
        </Pressable>
      </View>
      <View style={[s.aside, wide && { flex: 1 }]}>
        <Text accessibilityRole="header" style={[s.sectionTitle, { color: colors.text }]}>Daily work</Text>
        <View style={[s.list, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
          {actions.map((action, i) => <Pressable accessibilityRole="button" key={action.route} accessibilityLabel={action.label} onPress={() => navigation.navigate(action.route)}
            style={({ pressed }) => [s.action, { borderTopWidth: i ? 1 : 0, borderColor: colors.borderLight, opacity: pressed ? 0.65 : 1 }]}>
            <Icon name={action.icon as keyof typeof Icon.glyphMap} size={21} color={isDark ? colors.primaryLight : colors.primary} />
            <Text style={{ flex: 1, fontSize: 16, color: colors.text }}>{action.label}</Text>
            <Icon name="chevron-right" size={19} color={colors.textTertiary} />
          </Pressable>)}
        </View>
        <ProductionReminders navigation={navigation} />
      </View>
    </View>
  </ScrollView>;
}
const s = StyleSheet.create({
  page: { alignSelf: 'center', width: '100%', maxWidth: 1040, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 28 },
  heading: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  title: { fontSize: 32, fontFamily: 'Manrope_800ExtraBold', letterSpacing: -1.3 },
  sectionTitle: { fontSize: 18, fontFamily: 'Manrope_700Bold' },
  refresh: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  layout: { gap: 24 }, aside: { gap: 11 },
  feedback: { minHeight: 100, justifyContent: 'center', alignItems: 'center' },
  plan: { marginTop: 12, minHeight: 56, borderRadius: 14, alignItems: 'center', flexDirection: 'row', paddingHorizontal: 18, gap: 12 },
  list: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 16 },
  action: { alignItems: 'center', flexDirection: 'row', minHeight: 52, paddingVertical: 9, gap: 12 },
});
