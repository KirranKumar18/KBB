import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAppAlert } from '../components/AppAlert';
import DateFieldPicker from '../components/DateFieldPicker';
import SavedProductionPlans from '../components/SavedProductionPlans';
import { MobileChoice, MobileDateButton, MobileField, MobileForm, MobileSection } from '../components/mobile-form';
import { CASE_PRODUCTS } from '../constants/cases';
import { getPlanningStock, type PlanningStock } from '../database/queries/planningQueries';
import { saveProductionPlan } from '../database/queries/productionPlanQueries';
import { useAppStore } from '../store/useAppStore';
import { useTheme } from '../theme/ThemeContext';
import { formatLocalDate, getToday } from '../utils/dateHelpers';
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
  const [planTab, setPlanTab] = useState<'new' | 'saved'>(route.params?.planId ? 'saved' : 'new');
  useEffect(() => { if (route.params?.planId) setPlanTab('saved'); }, [route.params?.planId]);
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

  const tabs = <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}><MobileChoice label="New plan" selected={planTab === 'new'} onPress={() => setPlanTab('new')} /><MobileChoice label="Saved plans" selected={planTab === 'saved'} onPress={() => setPlanTab('saved')} /></View>;
  if (section === 'reorder') return <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <MobileSection title="Reorder watchlist" hint="Based on recent usage and each item’s stock threshold.">
      <MobileField label="Days of stock to cover" value={coverage} onChangeText={setCoverage} keyboardType="number-pad" maxLength={3} />
      {!validCoverage && <Text style={{ color: colors.error }}>Enter a whole number from 1 to 365.</Text>}
      {validCoverage && !suggestions.length && <Text style={detail}>Stock is above its targets.</Text>}
      {suggestions.map(item => <View key={item.id} style={{ borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.borderLight, paddingTop: 14, gap: 6 }}><Text style={{ color: colors.text, fontWeight: '600', fontSize: 16 }}>{item.name}</Text><Text style={{ color: item.onHand <= 0 ? colors.error : colors.warning }}>{item.onHand <= 0 ? 'Out of stock' : 'Below target'}</Text><Text style={detail}>{quantity(item.onHand)} {item.unit} available · {quantity(item.shortfall)} {item.unit} to reorder</Text></View>)}
    </MobileSection>
  </ScrollView>;
  if (planTab === 'saved') return <ScrollView contentContainerStyle={styles.content}>{tabs}<View style={{ height: 20 }} /><SavedProductionPlans selectedId={Number(route.params?.planId) || undefined} /></ScrollView>;
  return <MobileForm label="Save plan and reminder" onSave={save} saving={saving}>
    {tabs}
    <MobileSection title="Who is this for?" hint="This plan appears in your dashboard reminders.">
      <MobileField label="Supply to" value={customer} onChangeText={setCustomer} placeholder="Customer or business" autoCapitalize="words" maxLength={200} />
      <MobileDateButton label="Production date" value={productionDate} onPress={() => setDateField('production')} />
      <MobileDateButton label="Supply date" value={supplyDate} onPress={() => setDateField('supply')} />
      {dateField && <DateFieldPicker key={dateField} value={dateField === 'production' ? productionDate : supplyDate} onChange={dateField === 'production' ? setProductionDate : setSupplyDate} onClose={() => setDateField(null)} />}
    </MobileSection>
    <MobileSection title="Cases to produce" hint="Plans don’t reserve or change stock.">
      {CASE_PRODUCTS.map(product => <MobileField key={product.key} label={product.volumeLabel} suffix="cases" keyboardType="number-pad" placeholder="0" value={cases[product.key] ?? ''} onChangeText={value => setCases(previous => ({ ...previous, [product.key]: value }))} maxLength={8} />)}
      {production.invalidQuantity && <Text style={{ color: colors.error }}>Use whole numbers of cases.</Text>}
      {canProduce && <Text style={{ color: colors.success }}>Enough preforms and caps for this plan.</Text>}
      {production.materials.filter(item => item.shortfall > 0).map(({ item, shortfall }) => <Text key={item.id} style={{ color: colors.warning, lineHeight: 21 }}>{item.name}: {quantity(shortfall)} {item.unit} short</Text>)}
      {!!production.missing.length && <Text style={{ color: colors.error }}>Missing materials: {production.missing.join(', ')}</Text>}
    </MobileSection>
    <MobileSection title="Delivery notes"><MobileField label="Details (optional)" value={notes} onChangeText={setNotes} multiline placeholder="Address, contact or delivery instructions" maxLength={2000} /></MobileSection>
    {!!saveError && <Text accessibilityRole="alert" style={{ color: colors.error, lineHeight: 22 }}>{saveError}</Text>}
  </MobileForm>;
}
const styles = StyleSheet.create({
  content: { padding: 16, width: '100%', maxWidth: 600, alignSelf: 'center', paddingBottom: 32 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
});
