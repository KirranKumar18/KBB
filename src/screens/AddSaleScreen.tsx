import { allocateSaleCharges, saleTotal } from '../utils/saleCharges';
import { formatCurrency as chargeMoney } from '../utils/formatCurrency';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useAppAlert } from '../components/AppAlert';
import DateFieldPicker from '../components/DateFieldPicker';
import { MobileBill, OptionalDetails, MobileChoice, MobileDateButton, MobileField, MobileForm, MobileSection } from '../components/mobile-form';
import { getCaseProductConfig } from '../constants/cases';
import { getCurrentStock } from '../database/queries/inventoryQueries';
import { getAllPreformTypes } from '../database/queries/preformTypeQueries';
import { addBatchSales } from '../database/queries/salesQueries';
import { useAppStore } from '../store/useAppStore';
import { useTheme } from '../theme/ThemeContext';
import { PreformType } from '../types';
import { getToday } from '../utils/dateHelpers';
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
  const [gstPercent, setGstPercent] = useState('0');
  const [transportCost, setTransportCost] = useState('');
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
  const subtotal = selectedTypes.reduce((sum, type) => {
    const amount = Number(lines[type.id].cases) * Number(lines[type.id].rate);
    return sum + (Number.isFinite(amount) ? amount : 0);
  }, 0);
  const charges = saleTotal(subtotal, Number(gstPercent) || 0, Number(transportCost) || 0);
  const total = charges.total;
  const updateLine = (id: number, changes: Partial<SaleLine>) => {
    setLines(previous => ({ ...previous, [id]: { ...previous[id], ...changes } }));
  };

  const handleSave = async () => {
    if (saveLock.current) return;
    if (selectedTypes.length === 0) {
      showAlert('Select a bottle size', 'Choose at least one bottle size to sell.');
      return;
    }
    if (!gstPercent.trim() || !Number.isFinite(Number(gstPercent)) || Number(gstPercent) < 0 || Number(gstPercent) > 100) { showAlert('Invalid GST', 'Enter a GST percentage from 0 to 100.'); return; }
    if (!transportCost.trim() || !/^\d+(\.\d{1,2})?$/.test(transportCost.trim()) || !Number.isSafeInteger(Math.round(Number(transportCost) * 100))) { showAlert('Transport cost required', 'Enter transport cost in rupees, including 0 when there is no charge.'); return; }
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
      if (!/^\d+(\.\d{1,2})?$/.test(line.rate.trim()) || !Number.isFinite(caseRate) || caseRate <= 0 || !Number.isSafeInteger(Math.round(cases * caseRate * 100))) {
        showAlert('Invalid price', `Enter a positive price per case for ${type.name}.`);
        return;
      }
      entries.push({ preformTypeId: type.id, quantity: cases * packSize, rate: caseRate / packSize });
    }
    if (!Number.isSafeInteger(Math.round(total * 100))) { showAlert('Invalid total', 'The sale total is too large. Check the quantities and charges.'); return; }
    saveLock.current = true;
    setSaving(true);
    try {
      const allocations = allocateSaleCharges(selectedTypes.map(type => Number(lines[type.id].cases) * Number(lines[type.id].rate)), Number(gstPercent), Number(transportCost));
      const pricedEntries = entries.map((entry, index) => {
        const amount = allocations[index];
        return { ...entry, rate: (amount.subtotal + amount.gstAmount + amount.transportCost) / entry.quantity,
          notes: writeSaleDetails('', billNo, vehicleNo, amount) };
      });
      await addBatchSales(db, pricedEntries, customer.trim(), date, '');
      triggerRefresh();
      navigation.goBack();
    } catch (error) {
      showAlert('Sale could not be saved', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  };

  return <MobileForm label="Save sale" onSave={handleSave} saving={saving} disabled={loadState !== 'ready'} total={total}>
    <MobileSection title="Bottle sizes">
      {loadState === 'loading' && <Text style={{ color: colors.textSecondary }}>Loading stock…</Text>}
      {loadState === 'error' && <Text style={{ color: colors.error }}>Couldn’t load stock. Reopen this screen to retry.</Text>}
      {loadState === 'ready' && !types.length && <Text style={{ color: colors.textSecondary }}>Add a preform purchase to create finished stock.</Text>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{types.map(type => <MobileChoice key={type.id} label={getCaseProductConfig(type.name)!.volumeLabel} selected={!!lines[type.id]?.selected} disabled={saving} onPress={() => updateLine(type.id, { selected: !lines[type.id].selected })} />)}</View>
    </MobileSection>
    {selectedTypes.map(type => {
      const line = lines[type.id];
      const product = getCaseProductConfig(type.name)!;
      const bottles = Number(line.cases) * product.bottlesPerCase;
      return <MobileSection key={type.id} title={product.displayName} hint={`${Math.floor(Math.max(0, stock[type.id] ?? 0) / product.bottlesPerCase)} full cases available`}>
        <MobileField label="Quantity" suffix="cases" keyboardType="number-pad" value={line.cases} onChangeText={cases => updateLine(type.id, { cases })} maxLength={9} editable={!saving} />
        <MobileField label="Price per case (₹)" placeholder="0.00" keyboardType="decimal-pad" value={line.rate} onChangeText={rate => updateLine(type.id, { rate })} maxLength={13} editable={!saving} />
        {bottles > stock[type.id] && <Text style={{ color: colors.error }}>Not enough stock for this quantity.</Text>}
      </MobileSection>;
    })}
    <MobileSection title="GST and transport">
      <MobileField label="GST (%)" keyboardType="decimal-pad" value={gstPercent} onChangeText={setGstPercent} editable={!saving} />
      <MobileField label="Transport cost (₹) · required" placeholder="Enter 0 if no charge" keyboardType="decimal-pad" value={transportCost} onChangeText={setTransportCost} editable={!saving} />
      <Text style={{ color: colors.textSecondary }}>Bottles {chargeMoney(charges.subtotal)} + GST {chargeMoney(charges.gstAmount)} + transport {chargeMoney(charges.transportCost)}</Text>
    </MobileSection>
    <MobileSection title="Sale details">
      <MobileDateButton label="Sale date" value={date} onPress={() => setShowDatePicker(true)} />
      {showDatePicker && <DateFieldPicker value={date} onChange={setDate} onClose={() => setShowDatePicker(false)} />}
      <OptionalDetails title="Customer, bill and vehicle">
      <MobileField label="Customer (optional)" placeholder="Customer name" value={customer} onChangeText={setCustomer} autoCapitalize="words" editable={!saving} />
      <MobileField label="Bill number (optional)" value={billNo} onChangeText={setBillNo} editable={!saving} />
      <MobileField label="Vehicle number (optional)" value={vehicleNo} onChangeText={setVehicleNo} autoCapitalize="characters" editable={!saving} />
      </OptionalDetails>
    </MobileSection>
    <MobileBill bill={{ kind: 'sale', date, party: customer, billNo, vehicleNo, charges, total,
      lines: selectedTypes.map(type => ({ name: type.name, quantity: Number(lines[type.id].cases), unit: 'cases', rate: Number(lines[type.id].rate), amount: Number(lines[type.id].cases) * Number(lines[type.id].rate) })) }} />
  </MobileForm>;
}
