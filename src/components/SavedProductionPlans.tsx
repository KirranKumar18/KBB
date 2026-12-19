import React, { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { useProductionPlans } from '../screens/useProductionPlans';
import { finishProductionPlan } from '../database/queries/productionPlanQueries';
import { planDescription } from './ProductionReminders';
import { useAppAlert } from './AppAlert';
import { useTheme } from '../theme';
import { formatDate, getToday } from '../utils/dateHelpers';

export default function SavedProductionPlans({ selectedId }: { selectedId?: number }) {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const showAlert = useAppAlert();
  const { plans, state, refresh } = useProductionPlans();
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);
  const pending = plans.filter(plan => plan.status === 'planned');
  const rows = expanded ? plans : pending.filter(plan => plan.id === selectedId).concat(pending.filter(plan => plan.id !== selectedId));
  const close = async (id: number, status: 'completed' | 'cancelled') => {
    if (busy !== null) return;
    setBusy(id);
    try { await finishProductionPlan(db, id, status); }
    catch (error) { showAlert('Could not update plan', error instanceof Error ? error.message : 'Please try again.'); }
    finally { setBusy(null); }
  };
  return <View style={{ gap: 14, marginBottom: 20 }}>
    <Text accessibilityRole="header" style={{ color: colors.text, fontSize: 20, fontWeight: '700' }}>{expanded ? 'Plan history' : 'Upcoming plans'}</Text>
    {state === 'loading' && <ActivityIndicator color={colors.primary} />}
    {state === 'error' && <Pressable accessibilityRole="button" onPress={refresh} style={{ paddingVertical: 12 }}><Text style={{ color: colors.error }}>Couldn’t load plans. Tap to retry.</Text></Pressable>}
    {state === 'ready' && !pending.length && !expanded && <Text style={{ color: colors.textSecondary }}>No deliveries planned. Choose New plan to schedule one.</Text>}
    {rows.map(plan => <View key={plan.id} style={{ padding: 16, borderRadius: 12, gap: 8, backgroundColor: colors.card, borderWidth: 1, borderColor: plan.id === selectedId ? colors.primary : colors.borderLight }}>
      <Text style={{ color: colors.text, fontSize: 17, fontWeight: '700' }}>{plan.customer}</Text>
      <Text style={{ color: colors.textSecondary, lineHeight: 21 }}>{planDescription(plan)}</Text>
      <Text style={{ color: colors.textSecondary }}>Produce {formatDate(plan.production_date)}</Text>
      <Text style={{ color: plan.status === 'planned' && plan.supply_date < getToday() ? colors.error : colors.textSecondary }}>Supply {formatDate(plan.supply_date)}</Text>
      {!!plan.notes && <Text style={{ color: colors.textSecondary, lineHeight: 21 }}>{plan.notes}</Text>}
      {plan.status === 'planned' ? <View style={{ flexDirection: 'row', gap: 20, flexWrap: 'wrap' }}>
        <Pressable accessibilityRole="button" disabled={busy !== null} onPress={() => { void close(plan.id, 'completed'); }} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ color: colors.primary, fontWeight: '600' }}>{busy === plan.id ? 'Saving…' : 'Mark supplied'}</Text></Pressable>
        <Pressable accessibilityRole="button" disabled={busy !== null} onPress={() => { void close(plan.id, 'cancelled'); }} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ color: colors.textSecondary }}>Cancel plan</Text></Pressable>
      </View> : <Text style={{ color: colors.textSecondary }}>{plan.status === 'completed' ? 'Supplied' : 'Cancelled'}</Text>}
    </View>)}
    {plans.some(plan => plan.status !== 'planned') && <Pressable accessibilityRole="button" onPress={() => setExpanded(value => !value)} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ color: colors.primary }}>{expanded ? 'Show upcoming only' : `View all plans (${plans.length})`}</Text></Pressable>}
  </View>;
}
