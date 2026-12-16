import React from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useTheme } from '../theme';
import { useProductionPlans } from '../screens/useProductionPlans';
import { CASE_PRODUCTS } from '../constants/cases';
import { formatDate, getToday } from '../utils/dateHelpers';
import type { ProductionPlan } from '../database/queries/productionPlanQueries';

export function planDescription(plan: ProductionPlan) {
  return CASE_PRODUCTS.filter(product => plan.items[product.key] > 0)
    .map(product => `${plan.items[product.key].toLocaleString('en-IN')} cases · ${product.volumeLabel}`).join(', ');
}

export default function ProductionReminders({ navigation, lowStock = 0 }: { navigation: any; lowStock?: number }) {
  const { colors } = useTheme();
  const { plans, state, refresh } = useProductionPlans();
  const today = getToday();
  const pending = plans.filter(plan => plan.status === 'planned');
  return <View style={{ gap: 16 }}>
    {state === 'loading' && <ActivityIndicator accessibilityLabel="Loading reminders" color={colors.primary} />}
    {state === 'error' && <View style={{ gap: 8 }}><Text style={{ color: colors.error }}>Reminders couldn’t be loaded.</Text><Pressable accessibilityRole="button" onPress={refresh} style={{ paddingVertical: 12 }}><Text style={{ color: colors.primary }}>Try again</Text></Pressable></View>}
    {state === 'ready' && !pending.length && <View style={{ gap: 8, paddingVertical: 16 }}>
      <Icon name="calendar-check-outline" size={28} color={colors.textSecondary} />
      <Text style={{ color: colors.text, fontWeight: '600', fontSize: 16 }}>No production reminders</Text>
      <Text style={{ color: colors.textSecondary, lineHeight: 21 }}>Save a production plan with a customer and supply date to see it here.</Text>
    </View>}
    {pending.slice(0, 3).map(plan => {
      const overdue = plan.supply_date < today;
      const dueToday = plan.supply_date === today;
      const productionDue = plan.production_date <= today && plan.supply_date > today;
      return <Pressable key={plan.id} accessibilityRole="button" onPress={() => navigation.navigate('ProductionPlan', { planId: plan.id })}
        style={{ borderBottomWidth: 1, borderColor: colors.borderLight, paddingVertical: 12, gap: 6 }}>
        <Text style={{ color: overdue ? colors.error : dueToday || productionDue ? colors.warning : colors.textSecondary, fontWeight: '600', fontSize: 13 }}>
          {overdue ? 'Supply overdue' : dueToday ? 'Supply today' : productionDue ? 'Production due' : `Produce ${formatDate(plan.production_date)}`}
        </Text>
        <Text style={{ color: colors.text, fontSize: 17, fontWeight: '700' }}>{plan.customer}</Text>
        <Text style={{ color: colors.textSecondary, lineHeight: 21 }}>{planDescription(plan)}</Text>
        <Text style={{ color: colors.textSecondary }}>Supply {formatDate(plan.supply_date)}</Text>
      </Pressable>;
    })}
    {lowStock > 0 && <Pressable accessibilityRole="button" onPress={() => navigation.navigate('InventoryPlanning')} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 }}>
      <Icon name="alert-circle-outline" size={22} color={colors.warning} />
      <Text style={{ flex: 1, color: colors.text, lineHeight: 22 }}>{lowStock} {lowStock === 1 ? 'item needs' : 'items need'} a stock check</Text>
      <Icon name="chevron-right" size={20} color={colors.textSecondary} />
    </Pressable>}
    <Pressable accessibilityRole="button" onPress={() => navigation.navigate('ProductionPlan')} style={{ minHeight: 44, justifyContent: 'center' }}>
      <Text style={{ color: colors.primary, fontWeight: '600' }}>{pending.length ? 'View production plans' : 'Plan production'}</Text>
    </Pressable>
  </View>;
}
