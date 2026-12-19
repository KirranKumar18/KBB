import React from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useTheme } from '../theme';
import { useProductionPlans } from '../screens/useProductionPlans';
import { CASE_PRODUCTS } from '../constants/cases';
import { formatDate, getToday } from '../utils/dateHelpers';
import type { ProductionPlan } from '../database/queries/productionPlanQueries';

export function planDescription(plan: ProductionPlan) {
  return CASE_PRODUCTS.filter(product => plan.items[product.key] > 0)
    .map(product => `${plan.items[product.key].toLocaleString('en-IN')} cases · ${product.volumeLabel}`).join(', ');
}

export default function ProductionReminders({ navigation }: { navigation: any }) {
  const { colors } = useTheme();
  const { plans, state, refresh } = useProductionPlans();
  const today = getToday();
  const pending = plans.filter(plan => plan.status === 'planned');
  return <View style={{ gap: 16 }}>
    {state === 'loading' && <ActivityIndicator accessibilityLabel="Loading reminders" color={colors.primary} />}
    {state === 'error' && <View style={{ gap: 8 }}><Text style={{ color: colors.error }}>Reminders couldn’t be loaded.</Text><Pressable accessibilityRole="button" onPress={refresh} style={{ paddingVertical: 12 }}><Text style={{ color: colors.primary }}>Try again</Text></Pressable></View>}
    {!!pending.length && <Text accessibilityRole="header" style={{ color: colors.text, fontSize: 18, fontWeight: '700', marginTop: 10 }}>Upcoming deliveries</Text>}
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
  </View>;
}
