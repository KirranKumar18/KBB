import DateFieldPicker from '../components/DateFieldPicker';
import SavedProductionPlans from '../components/SavedProductionPlans';
import { saveProductionPlan } from '../database/queries/productionPlanQueries';
import { useAppAlert } from '../components/AppAlert';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { CASE_PRODUCTS } from '../constants/cases';
import { getPlanningStock, type PlanningStock } from '../database/queries/planningQueries';
import { useAppStore } from '../store/useAppStore';
import { useTheme } from '../theme/ThemeContext';
import { layout } from '../theme/layout';
import { formatDate, formatLocalDate, getToday } from '../utils/dateHelpers';
import { planProduction, reorderSuggestions, USAGE_DAYS } from '../utils/stockPlanning';

const quantity = (value: number) => value.toLocaleString('en-IN', { maximumFractionDigits: 3 });

export default function InventoryPlanningScreen({ route }: any) {
  const db = useSQLiteContext();
  const showAlert = useAppAlert();
  const [customer, setCustomer] = useState('');
  const [productionDate, setProductionDate] = useState(getToday());
  const [supplyDate, setSupplyDate] = useState(getToday());
  const [notes, setNotes] = useState('');
  const [dateField, setDateField] = useState<'production' | 'supply' | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const { colors } = useTheme();
  const refreshKey = useAppStore(state => state.refreshKey);
  const [stock, setStock] = useState<PlanningStock[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [coverage, setCoverage] = useState('14');
  const [cases, setCases] = useState<Record<string, string>>({});
  const section = route.name === 'ProductionPlan' ? 'production' : 'reorder';

  useEffect(() => {
    let active = true;
    const today = getToday();
    const start = new Date(`${today}T12:00:00`);
    start.setDate(start.getDate() - USAGE_DAYS + 1);
    getPlanningStock(db, formatLocalDate(start), today).then(
      rows => { if (active) { setStock(rows); setStatus('ready'); } },
      error => { if (active) { console.error('Failed to load inventory plan', error); setStatus('error'); } },
    );
    return () => { active = false; };
  }, [db, refreshKey]);

  const coverageDays = Number(coverage);
  const validCoverage = /^\d+$/.test(coverage) && coverageDays >= 1 && coverageDays <= 365;
  const suggestions = validCoverage ? reorderSuggestions(stock, coverageDays) : [];
  const production = planProduction(stock, CASE_PRODUCTS, cases);
  const canProduce = production.materials.length > 0 && production.missing.length === 0
    && !production.invalidQuantity && production.materials.every(row => row.shortfall === 0);
  const save = async () => {
    if (saving) return;
    const items = Object.fromEntries(CASE_PRODUCTS.map(product => [product.key, Number(cases[product.key] || 0)]).filter(([, value]) => Number(value) > 0)) as Record<string, number>;
    if (!customer.trim() || !Object.keys(items).length || production.invalidQuantity) {
      setSaveError('Enter whom to supply and a whole number of cases for at least one size.'); return;
    }
    if (supplyDate < productionDate) { setSaveError('Supply date must be on or after the production date.'); return; }
    setSaving(true); setSaveError(null);
    try {
      await saveProductionPlan(db, { customer: customer.trim(), production_date: productionDate, supply_date: supplyDate, items, notes: notes.trim() });
      setCustomer(''); setCases({}); setNotes('');
      showAlert('Plan saved', 'The production and supply reminder is now on the overview.');
    } catch (error) { setSaveError(error instanceof Error ? error.message : 'Could not save the plan. Please try again.'); }
    finally { setSaving(false); }
  };
  const card = [styles.card, { backgroundColor: colors.card, borderColor: colors.border }];
  const input = [styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface }];
  const detail = { color: colors.textSecondary, lineHeight: 20 };

  if (status !== 'ready') {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        {status === 'loading'
          ? <ActivityIndicator accessibilityLabel="Loading inventory plan" color={colors.primary} />
          : <Text style={{ color: colors.error }}>Inventory could not be loaded. Reopen this screen to retry.</Text>}
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView key={section} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {section === 'production' && <SavedProductionPlans selectedId={Number(route.params?.planId) || undefined} />}
      {section === 'reorder' ? (
      <View style={card}>
        <Text style={detail}>Targets use 30 days of stock usage and each item’s low-stock threshold.</Text>
        <View style={styles.row}>
          <Text style={[styles.label, styles.grow, { color: colors.text }]}>Days of stock to cover</Text>
          <TextInput accessibilityLabel="Days of stock to cover" style={input} keyboardType="number-pad" value={coverage} onChangeText={setCoverage} maxLength={3} />
        </View>
        {!validCoverage && <Text style={{ color: colors.error }}>Enter a whole number from 1 to 365.</Text>}
        {validCoverage && suggestions.length === 0 && <Text style={detail}>No active items are at or below their stock target.</Text>}
        {validCoverage && suggestions.length > 0 && (
          <Text accessibilityLiveRegion="polite" style={[styles.label, { color: colors.text }]}>
            {suggestions.length} {suggestions.length === 1 ? 'item needs' : 'items need'} a stock check
          </Text>
        )}
        {suggestions.map(item => (
          <View key={item.id} style={[styles.item, { borderColor: colors.borderLight }]}>
            <View style={styles.row}>
              <Text style={[styles.label, styles.grow, { color: colors.text }]}>{item.name}</Text>
              <Text style={{ color: item.onHand <= 0 ? colors.error : colors.warning, fontWeight: '700' }}>
                {item.onHand <= 0 ? 'Out of stock' : item.shortfall > 0 ? 'Below target' : 'At target'}
              </Text>
            </View>
            <Text style={detail}>On hand {quantity(item.onHand)} {item.unit} · Target {quantity(item.target)} {item.unit}</Text>
            <Text style={detail}>Shortfall {quantity(item.shortfall)} {item.unit}{item.coverDays !== null ? ` · About ${quantity(Math.floor(item.coverDays * 10) / 10)} days left` : ''}</Text>
          </View>
        ))}
      </View>
      ) : (
      <View style={card}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>New production plan</Text>
        <Text style={detail}>Plan whom to supply and when. Plans add reminders without changing stock.</Text>
        <Text style={[styles.label, { color: colors.text }]}>Supply to</Text>
        <TextInput accessibilityLabel="Customer or business to supply" placeholder="Customer or business name" placeholderTextColor={colors.textTertiary} style={[input, { width: '100%', textAlign: 'left' }]} value={customer} onChangeText={setCustomer} maxLength={200} />
        <Text style={[styles.label, { color: colors.text }]}>Production date</Text>
        <Pressable accessibilityRole="button" onPress={() => setDateField('production')} style={[input, { width: '100%', justifyContent: 'center' }]}><Text style={{ color: colors.text }}>{formatDate(productionDate)}</Text></Pressable>
        <Text style={[styles.label, { color: colors.text }]}>Supply date</Text>
        <Pressable accessibilityRole="button" onPress={() => setDateField('supply')} style={[input, { width: '100%', justifyContent: 'center' }]}><Text style={{ color: colors.text }}>{formatDate(supplyDate)}</Text></Pressable>
        {dateField && <DateFieldPicker key={dateField} value={dateField === 'production' ? productionDate : supplyDate} onChange={dateField === 'production' ? setProductionDate : setSupplyDate} onClose={() => setDateField(null)} />}
        <Text style={[styles.label, { color: colors.text }]}>Planned cases</Text>
        {CASE_PRODUCTS.map(product => (
          <View key={product.key} style={styles.row}>
            <View style={styles.grow}>
              <Text style={[styles.label, { color: colors.text }]}>{product.volumeLabel}</Text>
              <Text style={detail}>{product.bottlesPerCase} bottles per case</Text>
            </View>
            <TextInput
              accessibilityLabel={`${product.volumeLabel} planned cases`}
              style={input}
              keyboardType="number-pad"
              placeholder="0"
              placeholderTextColor={colors.textTertiary}
              value={cases[product.key] ?? ''}
              onChangeText={value => setCases(prev => ({ ...prev, [product.key]: value }))}
              maxLength={8}
            />
          </View>
        ))}
        {production.invalidQuantity && <Text style={{ color: colors.error }}>Use whole numbers of cases for each size.</Text>}
        {production.missing.length > 0 && <Text style={{ color: colors.error }}>Missing active items: {production.missing.join(', ')}.</Text>}
        {canProduce && <Text style={{ color: colors.success, fontWeight: '700' }}>Enough preforms and caps for this plan.</Text>}
        {!production.invalidQuantity && production.materials.map(({ item, quantity: required, shortfall }) => (
          <View key={item.id} style={[styles.item, { borderColor: colors.borderLight }]}>
            <Text style={[styles.label, { color: colors.text }]}>{item.name}</Text>
            <Text style={detail}>Required {quantity(required)} {item.unit} · On hand {quantity(item.onHand)} {item.unit}</Text>
            {shortfall > 0 && <Text style={{ color: colors.error, fontWeight: '700' }}>Short by {quantity(shortfall)} {item.unit}</Text>}
          </View>
        ))}
        <Text style={[styles.label, { color: colors.text }]}>Delivery details or notes (optional)</Text>
        <TextInput accessibilityLabel="Delivery details or notes" multiline placeholder="Delivery address, contact or special instructions" placeholderTextColor={colors.textTertiary} style={[input, { width: '100%', textAlign: 'left', minHeight: 88, textAlignVertical: 'top' }]} value={notes} onChangeText={setNotes} maxLength={2000} />
        {saveError && <Text accessibilityRole="alert" style={{ color: colors.error }}>{saveError}</Text>}
        <Pressable accessibilityRole="button" disabled={saving} onPress={() => { void save(); }} style={{ minHeight: 50, padding: 14, borderRadius: 12, alignItems: 'center', backgroundColor: colors.primary, opacity: saving ? 0.6 : 1 }}><Text style={{ color: '#FFF', fontWeight: '700' }}>{saving ? 'Saving…' : 'Save plan and reminder'}</Text></Pressable>
      </View>
      )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { width: '100%', maxWidth: layout.contentWidth, alignSelf: 'center', padding: layout.gutter, paddingBottom: layout.sectionGap },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  card: { borderWidth: 1, borderRadius: layout.cardRadius, padding: layout.gutter, gap: layout.gap },
  title: { fontSize: 20, fontWeight: '700' },
  label: { fontWeight: '700', fontSize: 15 },
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  input: { width: 90, minHeight: layout.touchTarget, borderWidth: 1, borderRadius: layout.controlRadius, padding: 10, textAlign: 'center', fontSize: 16 },
  item: { borderTopWidth: 1, paddingTop: 10, gap: 4 },
});
