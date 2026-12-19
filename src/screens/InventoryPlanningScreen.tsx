import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAppAlert } from '../components/AppAlert';
import DateFieldPicker from '../components/DateFieldPicker';
import SavedProductionPlans from '../components/SavedProductionPlans';
import { MobileDateButton, MobileField, MobileForm, MobileSection } from '../components/mobile-form';
import { CASE_PRODUCTS } from '../constants/cases';
import { getPlanningStock, type PlanningStock } from '../database/queries/planningQueries';
import { saveProductionPlan } from '../database/queries/productionPlanQueries';
import { useAppStore } from '../store/useAppStore';
import { useTheme } from '../theme/ThemeContext';
import { formatLocalDate, getToday } from '../utils/dateHelpers';
import { planProduction, reorderSuggestions, USAGE_DAYS } from '../utils/stockPlanning';

const quantity = (value: number) => value.toLocaleString('en-IN', { maximumFractionDigits: 3 });

function PlanForm({ route, navigation }: any) {
  const db = useSQLiteContext();
  const showAlert = useAppAlert();
  const [customer, setCustomer] = useState('');
  const [productionDate, setProductionDate] = useState(getToday());
  const [supplyDate, setSupplyDate] = useState(getToday());
  const [notes, setNotes] = useState('');
  const [dateField, setDateField] = useState<'production' | 'supply' | null>(null);
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [attempt, setAttempt] = useState(0);
  const [saveError, setSaveError] = useState<string | null>(null);

  const { colors } = useTheme();
  const refreshKey = useAppStore(state => state.refreshKey);
  const [stock, setStock] = useState<PlanningStock[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [coverage, setCoverage] = useState('14');
  const [cases, setCases] = useState<Record<string, string>>({});
  const section = route.name === 'NewPlan' ? 'production' : 'reorder';

  useEffect(() => {
    let active = true;
    setStatus('loading');
    const today = getToday();
    const start = new Date(`${today}T12:00:00`);
    start.setDate(start.getDate() - USAGE_DAYS + 1);
    getPlanningStock(db, formatLocalDate(start), today).then(
      rows => { if (active) { setStock(rows); setStatus('ready'); } },
      error => { if (active) { console.error('Failed to load inventory plan', error); setStatus('error'); } },
    );
    return () => { active = false; };
  }, [db, refreshKey, attempt]);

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
      setSaveError('Enter the customer for this delivery.'); return;
    }
    if (supplyDate < productionDate) { setSaveError('Supply date must be on or after the production date.'); return; }
    setSaving(true); setSaveError(null);
    try {
      await saveProductionPlan(db, { customer: customer.trim(), production_date: productionDate, supply_date: supplyDate, items, notes: notes.trim() });
      setCustomer(''); setCases({}); setNotes('');
      navigation.popTo('ProductionPlan');
      showAlert('Plan saved', 'Your delivery is in Upcoming plans.');
    } catch (error) { setSaveError(error instanceof Error ? error.message : 'Could not save the plan. Please try again.'); }
    finally { setSaving(false); }
  };
  const detail = { color: colors.textSecondary, lineHeight: 20 };

  if (status !== 'ready') {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        {status === 'loading'
          ? <ActivityIndicator accessibilityLabel="Loading inventory plan" color={colors.primary} />
          : <Pressable accessibilityRole="button" onPress={() => setAttempt(n => n + 1)} style={{ padding: 16 }}><Text style={{ color: colors.error }}>Couldn’t load stock. Tap to retry.</Text></Pressable>}
      </View>
    );
  }

  if (section === 'reorder') return <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <MobileSection title="Reorder watchlist" hint="Based on recent usage and each item’s stock threshold.">
      <MobileField label="Days of stock to cover" value={coverage} onChangeText={setCoverage} keyboardType="number-pad" maxLength={3} />
      {!validCoverage && <Text style={{ color: colors.error }}>Enter a whole number from 1 to 365.</Text>}
      {validCoverage && !suggestions.length && <Text style={detail}>Stock is above its targets.</Text>}
      {suggestions.map(item => <View key={item.id} style={{ borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.borderLight, paddingTop: 14, gap: 6 }}><Text style={{ color: colors.text, fontWeight: '600', fontSize: 16 }}>{item.name}</Text><Text style={{ color: item.onHand <= 0 ? colors.error : colors.warning }}>{item.onHand <= 0 ? 'Out of stock' : 'Below target'}</Text><Text style={detail}>{quantity(item.onHand)} {item.unit} available · {quantity(item.shortfall)} {item.unit} to reorder</Text></View>)}
    </MobileSection>
  </ScrollView>;
  const next = () => {
    if (!Object.values(cases).some(value => Number(value) > 0) || production.invalidQuantity) {
      setSaveError('Enter a whole number of cases for at least one size.');
      return;
    }
    setSaveError(null);
    setStep(2);
  };
  return <MobileForm key={step} label={step === 1 ? 'Continue to delivery' : 'Save plan'} onSave={step === 1 ? next : save} saving={saving}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
      <Text style={{ color: colors.textSecondary }}>Step {step} of 2</Text>
      {step === 2 && <Pressable accessibilityRole="button" disabled={saving} onPress={() => { setSaveError(null); setStep(1); }} style={{ padding: 12 }}>
        <Text style={{ color: colors.text, fontWeight: '600' }}>Edit cases</Text>
      </Pressable>}
    </View>
    {step === 1 ? (
    <MobileSection title="How many cases?" hint="Enter cases for the sizes in this delivery.">
      {CASE_PRODUCTS.map(product => <View key={product.key} style={styles.caseRow}>
        <Text style={{ flex: 1, color: colors.text, fontSize: 16, fontWeight: '600' }}>{product.volumeLabel}</Text>
        <TextInput accessibilityLabel={product.volumeLabel + ' cases'} keyboardType="number-pad" placeholder="0"
          value={cases[product.key] ?? ''} onChangeText={value => setCases(previous => ({ ...previous, [product.key]: value }))}
          placeholderTextColor={colors.textTertiary} maxLength={8}
          style={[styles.caseInput, { borderColor: colors.border, color: colors.text, backgroundColor: colors.surface }]} />
        <Text style={detail}>cases</Text>
      </View>)}
      {production.invalidQuantity && <Text style={{ color: colors.error }}>Use whole numbers of cases.</Text>}
      {canProduce && <Text style={{ color: colors.success }}>Stock covers these cases.</Text>}
      {production.materials.filter(item => item.shortfall > 0).map(({ item, shortfall }) => <Text key={item.id} style={{ color: colors.warning, lineHeight: 21 }}>{item.name}: {quantity(shortfall)} {item.unit} short</Text>)}
      {!!production.missing.length && <Text style={{ color: colors.error }}>Missing bottle products: {production.missing.join(', ')}</Text>}
    </MobileSection>
    ) : (
    <MobileSection title="Delivery" hint={CASE_PRODUCTS.filter(product => Number(cases[product.key]) > 0)
      .map(product => product.volumeLabel + ' × ' + cases[product.key] + (Number(cases[product.key]) === 1 ? ' case' : ' cases')).join(', ')}>
      <MobileField label="Customer" value={customer} onChangeText={setCustomer} placeholder="Customer or business" autoCapitalize="words" maxLength={200} />
      <MobileDateButton label="Production date" value={productionDate} onPress={() => setDateField('production')} />
      <MobileDateButton label="Supply date" value={supplyDate} onPress={() => setDateField('supply')} />
      {dateField && <DateFieldPicker key={dateField} value={dateField === 'production' ? productionDate : supplyDate} onChange={dateField === 'production' ? setProductionDate : setSupplyDate} onClose={() => setDateField(null)} />}
      <MobileField label="Delivery notes (optional)" value={notes} onChangeText={setNotes} multiline placeholder="Address, contact or delivery instructions" maxLength={2000} />
    </MobileSection>
    )}
    {!!saveError && <Text accessibilityRole="alert" style={{ color: colors.error, lineHeight: 22 }}>{saveError}</Text>}
  </MobileForm>;
}
export default function InventoryPlanningScreen({ navigation, route }: any) {
  const { colors } = useTheme();
  if (route.name !== 'ProductionPlan') return <PlanForm navigation={navigation} route={route} />;
  return <ScrollView contentContainerStyle={[styles.content, { gap: 20 }]}>
    <Pressable accessibilityRole="button" onPress={() => navigation.navigate('NewPlan')}
      style={{ backgroundColor: colors.primary, alignItems: 'center', padding: 14, minHeight: 48, borderRadius: 12 }}>
      <Text style={{ color: 'white', fontSize: 16, fontWeight: '700' }}>New plan</Text>
    </Pressable>
    <SavedProductionPlans selectedId={Number(route.params?.planId) || undefined} />
    <Pressable accessibilityRole="button" onPress={() => navigation.navigate('InventoryPlanning')}
      style={{ minHeight: 52, justifyContent: 'center', borderTopWidth: 1, borderColor: colors.borderLight }}>
      <Text style={{ color: colors.text, fontWeight: '600' }}>View reorder watchlist</Text>
    </Pressable>
  </ScrollView>;
}
const styles = StyleSheet.create({
  content: { padding: 16, width: '100%', maxWidth: 600, alignSelf: 'center', paddingBottom: 32 },
  caseRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  caseInput: { width: 88, minHeight: 48, fontSize: 17, paddingHorizontal: 10, textAlign: 'right', borderWidth: 1, borderRadius: 8 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
});
