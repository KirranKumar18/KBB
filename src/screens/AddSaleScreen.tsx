import TransactionFormLayout from '../components/TransactionFormLayout';
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Platform, KeyboardAvoidingView } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import DateFieldPicker from '../components/DateFieldPicker';
import { useAppAlert } from '../components/AppAlert';
import { getCaseProductConfig } from '../constants/cases';
import { getAllPreformTypes } from '../database/queries/preformTypeQueries';
import { addBatchSales } from '../database/queries/salesQueries';
import { getCurrentStock } from '../database/queries/inventoryQueries';
import { useTheme } from '../theme/ThemeContext';
import { useAppStore } from '../store/useAppStore';
import { layout } from '../theme/layout';
import { PreformType } from '../types';
import { getToday, formatDate } from '../utils/dateHelpers';
import { formatCurrency, formatNumber } from '../utils/formatCurrency';
import { writeSaleDetails } from '../utils/saleDetails';

type SaleLine = { selected: boolean; cases: string; rate: string };

export default function AddSaleScreen({ navigation }: any) {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const showAlert = useAppAlert();
  const { refreshKey, triggerRefresh } = useAppStore();
  const [types, setTypes] = useState<PreformType[]>([]);
  const [lines, setLines] = useState<Record<number, SaleLine>>({});
  const [stock, setStock] = useState<Record<number, number>>({});
  const [loadState, setLoadState] = useState('loading');
  const [customer, setCustomer] = useState('');
  const [billNo, setBillNo] = useState('');
  const [vehicleNo, setVehicleNo] = useState('');
  const [date, setDate] = useState(getToday());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const saveLock = useRef(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const bottleTypes = (await getAllPreformTypes(db)).filter(type => getCaseProductConfig(type.name));
        const balances = await Promise.all(bottleTypes.map(async type => [type.id, await getCurrentStock(db, type.id)] as const));
        if (!active) return;
        setTypes(bottleTypes);
        setStock(Object.fromEntries(balances));
        setLines(previous => Object.fromEntries(bottleTypes.map((type, index) => [type.id,
          previous[type.id] ?? { selected: index === 0, cases: '1', rate: '' },
        ])));
        setLoadState('ready');
      } catch {
        if (active) setLoadState('error');
      }
    })();
    return () => { active = false; };
  }, [db, refreshKey]);

  const selectedTypes = types.filter(type => lines[type.id]?.selected);
  const total = selectedTypes.reduce((sum, type) => {
    const amount = Number(lines[type.id].cases) * Number(lines[type.id].rate);
    return sum + (Number.isFinite(amount) ? amount : 0);
  }, 0);
  const updateLine = (id: number, changes: Partial<SaleLine>) => {
    setLines(previous => ({ ...previous, [id]: { ...previous[id], ...changes } }));
  };

  const handleSave = async () => {
    if (saveLock.current) return;
    if (selectedTypes.length === 0) {
      showAlert('Select a bottle size', 'Choose at least one bottle size to sell.');
      return;
    }
    const entries = [];
    for (const type of selectedTypes) {
      const line = lines[type.id];
      const cases = Number(line.cases);
      const caseRate = Number(line.rate);
      const packSize = getCaseProductConfig(type.name)!.bottlesPerCase;
      if (!Number.isSafeInteger(cases) || cases <= 0 || !Number.isSafeInteger(cases * packSize)) {
        showAlert('Invalid quantity', `Enter a positive whole number of cases for ${type.name}.`);
        return;
      }
      if (!Number.isFinite(caseRate) || caseRate <= 0 || !Number.isSafeInteger(Math.round(cases * caseRate * 100))) {
        showAlert('Invalid price', `Enter a positive price per case for ${type.name}.`);
        return;
      }
      entries.push({ preformTypeId: type.id, quantity: cases * packSize, rate: caseRate / packSize });
    }
    saveLock.current = true;
    setSaving(true);
    try {
      await addBatchSales(db, entries, customer.trim(), date, writeSaleDetails('', billNo, vehicleNo));
      triggerRefresh();
      navigation.goBack();
    } catch (error) {
      showAlert('Sale could not be saved', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  };

  const inputStyle = [styles.input, { backgroundColor: colors.card, color: colors.text, borderColor: colors.border }];
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[styles.content, Platform.OS === 'web' && { maxWidth: '100%', padding: 0, paddingBottom: 24 }]} keyboardShouldPersistTaps="handled">
        <TransactionFormLayout bill={{
          kind: 'sale', date, party: customer, billNo, vehicleNo,
          lines: selectedTypes.map(type => {
            const line = lines[type.id];
            const config = getCaseProductConfig(type.name)!;
            const quantity = Number(line.cases);
            const rate = Number(line.rate);
            return { name: config.displayName, quantity, unit: 'cases', rate, amount: quantity * rate,
              detail: `${config.bottlesPerCase} bottles per case · ${Number.isFinite(quantity * config.bottlesPerCase) ? formatNumber(quantity * config.bottlesPerCase) : '—'} bottles` };
          }), total,
        }}>
        <Text style={[styles.label, { color: colors.text }]}>Bottle sizes</Text>
        <Text style={{ color: colors.textSecondary }}>Choose one or more sizes.</Text>
        {loadState === 'loading' && <Text style={{ color: colors.textSecondary }}>Loading bottle stock…</Text>}
        {loadState === 'error' && <Text style={{ color: colors.error }}>Stock could not be loaded. Reopen this screen to retry.</Text>}
        {loadState === 'ready' && types.length === 0 && <Text style={{ color: colors.textSecondary }}>No bottle products available. Use Convert to cases to add stock.</Text>}
        <View style={styles.chips}>
          {types.map(type => (
            <Pressable key={type.id} accessibilityRole="checkbox" accessibilityState={{ checked: lines[type.id].selected }}
              onPress={() => updateLine(type.id, { selected: !lines[type.id].selected })} disabled={saving}
              style={[styles.chip, { backgroundColor: lines[type.id].selected ? colors.primary : colors.card, borderColor: colors.border }]}>
              <Text style={{ color: lines[type.id].selected ? '#FFF' : colors.text }}>{getCaseProductConfig(type.name)?.volumeLabel ?? type.name}</Text>
            </Pressable>
          ))}
        </View>
        {selectedTypes.map(type => {
          const packSize = getCaseProductConfig(type.name)!.bottlesPerCase;
          const line = lines[type.id];
          const bottles = Number(line.cases) * packSize;
          const amount = Number(line.cases) * Number(line.rate);
          return (
            <View key={type.id} style={[styles.card, { borderColor: colors.border, backgroundColor: colors.card }]}>
              <Text style={[styles.label, { color: colors.text }]}>{type.name}</Text>
              <Text style={{ color: colors.textSecondary }}>{packSize} bottles per case · {formatNumber(Math.max(0, stock[type.id]))} bottles available</Text>
              <View style={styles.row}>
                <View style={styles.field}>
                  <Text style={{ color: colors.text }}>Quantity (cases)</Text>
                  <TextInput accessibilityLabel={`${type.name} quantity in cases`} style={inputStyle} keyboardType="number-pad" value={line.cases}
                    editable={!saving} onChangeText={cases => updateLine(type.id, { cases })} maxLength={9} />
                </View>
                <View style={styles.field}>
                  <Text style={{ color: colors.text }}>Price per case (₹)</Text>
                  <TextInput accessibilityLabel={`${type.name} price per case`} style={inputStyle} keyboardType="decimal-pad" value={line.rate}
                    editable={!saving} onChangeText={rate => updateLine(type.id, { rate })} placeholder="0.00" placeholderTextColor={colors.textTertiary} maxLength={13} />
                </View>
              </View>
              <Text style={{ color: bottles > stock[type.id] ? colors.error : colors.textSecondary }}>
                {formatNumber(Number.isFinite(bottles) ? bottles : 0)} bottles · {formatCurrency(Number.isFinite(amount) ? amount : 0)}
                {bottles > stock[type.id] ? ' · Insufficient stock' : ''}
              </Text>
            </View>
          );
        })}
        {Platform.OS !== 'web' && <Text style={[styles.total, { color: colors.primary }]}>Total {formatCurrency(total)}</Text>}
        <Pressable accessibilityRole="button" style={inputStyle} onPress={() => setShowDatePicker(true)} disabled={saving}>
          <Text style={{ color: colors.text }}>Sale date · {formatDate(date)}</Text>
        </Pressable>
        {showDatePicker && <DateFieldPicker value={date} onChange={setDate} onClose={() => setShowDatePicker(false)} />}
        {([
          ['Customer (optional)', customer, setCustomer],
          ['Bill no (optional)', billNo, setBillNo],
          ['Vehicle no (optional)', vehicleNo, setVehicleNo],
        ] as const).map(([label, value, onChangeText]) => (
          <View key={label} style={{ gap: 8 }}>
            <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
            <TextInput accessibilityLabel={label} style={inputStyle} value={value} onChangeText={onChangeText} editable={!saving} maxLength={150} />
          </View>
        ))}
        <Pressable accessibilityRole="button" disabled={saving || loadState !== 'ready'} onPress={handleSave}
          style={[styles.button, { backgroundColor: colors.primary, opacity: saving || loadState !== 'ready' ? 0.5 : 1 }]}>
          <Text style={styles.buttonText}>{saving ? 'Saving…' : 'Save sale'}</Text>
        </Pressable>
        </TransactionFormLayout>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: layout.contentWidth, alignSelf: 'center', padding: layout.gutter, paddingBottom: 40, gap: layout.gap },
  label: { fontSize: 15, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: layout.touchTarget, justifyContent: 'center', paddingHorizontal: 14, borderWidth: 1, borderRadius: layout.controlRadius },
  card: { padding: layout.gutter, borderWidth: 1, borderRadius: layout.cardRadius, gap: layout.gap },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: layout.gap },
  field: { flexGrow: 1, flexBasis: 130, gap: 8 },
  input: { minHeight: layout.touchTarget, borderWidth: 1, borderRadius: layout.controlRadius, padding: 12, fontSize: 16, justifyContent: 'center' },
  total: { fontSize: 24, fontFamily: 'Manrope_800ExtraBold' },
  button: { minHeight: layout.touchTarget, borderRadius: layout.controlRadius, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  buttonText: { color: '#FFF', fontWeight: '700', fontSize: 16 },
});
