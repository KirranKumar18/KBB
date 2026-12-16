import React from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useTheme, layout } from '../theme';
import { AppHeader } from '../components';
import AnimatedNumber from '../components/AnimatedNumber';
import ProductionReminders from '../components/ProductionReminders';
import { getCaseProductConfig } from '../constants/cases';
import { useOverview } from './useOverview';

export default function DashboardScreen({ navigation }: any) {
  const { colors } = useTheme();
  const { stock, state, refresh } = useOverview('stock');
  const cases = stock.reduce((sum, row) => {
    const product = getCaseProductConfig(row.preform_name);
    return sum + (product ? Math.floor(Math.max(0, row.current_stock) / product.bottlesPerCase) : 0);
  }, 0);
  const low = stock.filter(row => row.current_stock <= row.low_stock_threshold).length;
  return <View style={{ flex: 1, backgroundColor: colors.background }}>
    <AppHeader title="KB Beverages" onProfilePress={() => navigation.navigate('Settings')} />
    <ScrollView contentContainerStyle={styles.page} refreshControl={<RefreshControl refreshing={state === 'refreshing'} onRefresh={refresh} />}>
      <View style={styles.heading}><Text style={[styles.title, { color: colors.text }]}>Overview</Text>
        <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Features')} style={[styles.features, { backgroundColor: colors.primary }]}>
          <Icon name="view-grid-outline" size={19} color="#FFF" /><Text style={{ color: '#FFF', fontWeight: '600' }}>All features</Text>
        </Pressable>
      </View>
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
        <Text style={[styles.section, { color: colors.text }]}>Reminders and alerts</Text>
        <ProductionReminders navigation={navigation} lowStock={state === 'ready' ? low : 0} />
      </View>
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
        <Text style={[styles.section, { color: colors.text }]}>Stock at a glance</Text>
        {state === 'loading' ? <ActivityIndicator color={colors.primary} /> : state === 'error' ? <Pressable accessibilityRole="button" onPress={refresh}><Text style={{ color: colors.error }}>Couldn’t load stock. Tap to retry.</Text></Pressable> : <>
          <AnimatedNumber value={cases} style={{ color: colors.text, fontSize: 32, fontWeight: '700' }} />
          <Text style={{ color: colors.textSecondary }}>Full cases available</Text>
          <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Products')} style={styles.link}><Text style={{ color: colors.primary, fontWeight: '600' }}>Open inventory</Text><Icon name="arrow-right" size={19} color={colors.primary} /></Pressable>
        </>}
      </View>
    </ScrollView>
  </View>;
}
const styles = StyleSheet.create({
  page: { padding: 16, gap: 20, maxWidth: layout.contentWidth, width: '100%', alignSelf: 'center', paddingBottom: 32 },
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { fontSize: 25, fontWeight: '700' },
  features: { minHeight: 46, paddingHorizontal: 14, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  card: { padding: 20, gap: 14, borderWidth: 1, borderRadius: 16 },
  section: { fontSize: 19, fontWeight: '700' },
  link: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
