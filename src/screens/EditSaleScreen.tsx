import { saleTotal } from '../utils/saleCharges';
import { usesSharedInventory } from '../services/sharedInventory';
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Platform, KeyboardAvoidingView } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import DateFieldPicker from '../components/DateFieldPicker';
import { useAppAlert } from '../components/AppAlert';
import { useSQLiteContext } from 'expo-sqlite';
import { useTheme } from '../theme/ThemeContext';
import { useAppStore } from '../store/useAppStore';
import { getAllPreformTypes } from '../database/queries/preformTypeQueries';
import { getSaleById, updateSale, softDeleteSale } from '../database/queries/salesQueries';
import { getCurrentStock } from '../database/queries/inventoryQueries';
import { ChipSelector, ConfirmDialog } from '../components';
import { PreformType } from '../types';
import { formatDate } from '../utils/dateHelpers';
import { formatCurrency, formatNumber } from '../utils/formatCurrency';
import { getCaseProductConfig } from '../constants/cases';
import { readSaleDetails, writeSaleDetails } from '../utils/saleDetails';

export default function EditSaleScreen({ navigation, route }: any) {
  const showAlert = useAppAlert();
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { refreshKey, triggerRefresh } = useAppStore();
  const { saleId } = route.params;

  const [preformTypes, setPreformTypes] = useState<PreformType[]>([]);
  const [preformTypeId, setPreformTypeId] = useState(0);
  const [quantity, setQuantity] = useState('');
  const [rate, setRate] = useState('');
  const [customer, setCustomer] = useState('');
  const [date, setDate] = useState('');
  const [notes, setNotes] = useState('');
  const [billNo, setBillNo] = useState('');
  const [vehicleNo, setVehicleNo] = useState('');
  const [gstPercent, setGstPercent] = useState('0');
  const [transportCost, setTransportCost] = useState('0');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [loading, setLoading] = useState(true);
  const [originalQuantity, setOriginalQuantity] = useState(0);
  const [originalTypeId, setOriginalTypeId] = useState(0);
  const [availableStock, setAvailableStock] = useState<number | null>(null);
  const [loadingStock, setLoadingStock] = useState(false);

  useEffect(() => {
    (async () => {
      const allTypes = await getAllPreformTypes(db);
      const bottleTypes = allTypes.filter(
        t => t.name.toLowerCase().includes('bottle') && !t.name.toLowerCase().startsWith('label')
      );
      setPreformTypes(bottleTypes);
      const sale = await getSaleById(db, saleId);
      if (sale) {
        setPreformTypeId(sale.preform_type_id);
        const packSize = getCaseProductConfig(sale.preform_name)?.bottlesPerCase ?? 1;
        setQuantity(String(sale.quantity / packSize));
        setRate(String(readSaleDetails(sale.notes).charges ? readSaleDetails(sale.notes).charges!.subtotal / sale.quantity * packSize : sale.rate * packSize));
        setCustomer(sale.customer);
        setDate(sale.date);
        const details = readSaleDetails(sale.notes);
        setNotes(details.notes);
        setBillNo(details.billNo);
        setVehicleNo(details.vehicleNo);
        setGstPercent(String(details.charges?.gstPercent ?? 0));
        setTransportCost(String(details.charges?.transportCost ?? 0));
        setOriginalQuantity(sale.quantity);
        setOriginalTypeId(sale.preform_type_id);
      }
      setLoading(false);
    })();
  }, [db, saleId]);

  // Fetch available stock whenever the selected type changes
  useEffect(() => {
    if (!preformTypeId || loading) return;
    let current = true;
    (async () => {
      setLoadingStock(true);
      try {
        const stock = await getCurrentStock(db, preformTypeId);
        // If editing the same type, add back the original quantity (since we're replacing it)
        const adjustedStock = preformTypeId === originalTypeId ? stock + originalQuantity : stock;
        if (current) setAvailableStock(adjustedStock);
      } catch (err) {
        console.error('Error fetching stock:', err);
        if (current) setAvailableStock(null);
      } finally {
        if (current) setLoadingStock(false);
      }
    })();
    return () => { current = false; };
  }, [db, preformTypeId, loading, originalTypeId, originalQuantity, refreshKey]);

  const packSize = getCaseProductConfig(preformTypes.find(type => type.id === preformTypeId)?.name ?? '')?.bottlesPerCase ?? 1;
  const bottleQuantity = Number(quantity) * packSize;
  const numQty = Math.round(bottleQuantity);
  const numRate = Number(rate);
  const charges = saleTotal((Number(quantity) || 0) * (numRate || 0), Number(gstPercent) || 0, Number(transportCost) || 0);
  const total = charges.total;

  const handleSave = async () => {
    if (!preformTypeId || !Number.isSafeInteger(numQty) || numQty <= 0 || Math.abs(bottleQuantity - numQty) > 0.000001) {
      showAlert('Invalid Quantity', 'Enter a positive case quantity that converts to a whole number of bottles.');
      return;
    }
    if (!Number.isFinite(numRate) || numRate <= 0 || !Number.isFinite(total)) {
      showAlert('Invalid Rate', 'Enter a positive price per case.');
      return;
    }
    if (!gstPercent.trim() || !Number.isFinite(Number(gstPercent)) || Number(gstPercent) < 0 || Number(gstPercent) > 100 || !transportCost.trim() || !/^\d+(\.\d{1,2})?$/.test(transportCost.trim())) { showAlert('Invalid charges', 'Enter GST from 0 to 100 and transport cost, including 0 if no charge.'); return; }
    setSaving(true);
    try {
      const stock = await getCurrentStock(db, preformTypeId);
      const sellableStock = stock + (preformTypeId === originalTypeId ? originalQuantity : 0);
      if (!usesSharedInventory() && numQty > sellableStock) {
        showAlert('Insufficient Stock', `Available to sell: ${formatNumber(Math.max(0, sellableStock))} bottles. Requested: ${formatNumber(numQty)} bottles.`);
        return;
      }
      await updateSale(db, saleId, preformTypeId, numQty, total / numQty, customer.trim(), date, writeSaleDetails(notes, billNo, vehicleNo, charges));
      triggerRefresh();
      navigation.goBack();
    } catch (err) { showAlert('Could not save sale', err instanceof Error ? err.message : 'Please try again.'); } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    try {
      await softDeleteSale(db, saleId);
      triggerRefresh();
      setShowDelete(false);
      navigation.goBack();
    } catch (error) { showAlert('Could not delete sale', error instanceof Error ? error.message : 'Please try again.'); }
  };

  if (loading) return <View style={[styles.container, { backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' }]}><Text style={{ color: colors.textSecondary }}>Loading...</Text></View>;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={[styles.container, { backgroundColor: colors.background }]} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <TouchableOpacity style={[styles.dateButton, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => setShowDatePicker(true)}>
          <MaterialCommunityIcons name="calendar" size={20} color={colors.primary} />
          <Text style={[styles.dateText, { color: colors.text }]}>{date ? formatDate(date) : 'Select date'}</Text>
        </TouchableOpacity>
        {showDatePicker && <DateFieldPicker value={date} onChange={setDate} onClose={() => setShowDatePicker(false)} />}

        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Customer</Text>
          <TextInput style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text }]} value={customer} onChangeText={setCustomer} placeholder="Customer name" placeholderTextColor={colors.textTertiary} />
        </View>

        <ChipSelector items={preformTypes} selectedId={preformTypeId} onSelect={setPreformTypeId} label="Bottle Size" />
        {/* Available stock indicator */}
        {preformTypeId > 0 && (
          <View style={[styles.stockIndicator, {
            backgroundColor: availableStock !== null && availableStock <= 0 ? colors.errorLight : colors.successLight,
          }]}>
            <MaterialCommunityIcons
              name={availableStock !== null && availableStock <= 0 ? 'alert-circle-outline' : 'package-variant'}
              size={14}
              color={availableStock !== null && availableStock <= 0 ? colors.error : colors.success}
            />
            <Text style={[styles.stockIndicatorText, {
              color: availableStock !== null && availableStock <= 0 ? colors.error : colors.success,
            }]}>
              {loadingStock ? 'Checking stock...' : availableStock !== null ? `${formatNumber(Math.max(0, availableStock))} bottles available to sell` : 'Stock unavailable'}
            </Text>
          </View>
        )}

        <View style={styles.rowInputs}>
          <View style={styles.halfField}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Quantity (cases)</Text>
            <TextInput style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text }]} value={quantity} onChangeText={setQuantity} keyboardType="numeric" placeholder="0" placeholderTextColor={colors.textTertiary} />
          </View>
          <View style={styles.halfField}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Price per case (₹)</Text>
            <TextInput style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text }]} value={rate} onChangeText={setRate} keyboardType="numeric" placeholder="0.00" placeholderTextColor={colors.textTertiary} />
          </View>
        </View>

        <Text style={{ color: colors.textSecondary, marginBottom: 16 }}>{packSize} bottles per case · {formatNumber(numQty)} bottles</Text>

        {([
          ['Bill no (optional)', billNo, setBillNo],
          ['Vehicle no (optional)', vehicleNo, setVehicleNo],
        ] as const).map(([label, value, onChangeText]) => (
          <View key={label} style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{label}</Text>
            <TextInput accessibilityLabel={label} style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text }]}
              value={value} onChangeText={onChangeText} maxLength={150} />
          </View>
        ))}

        {([['GST (%)', gstPercent, setGstPercent], ['Transport cost (₹) · required', transportCost, setTransportCost]] as const).map(([label, value, onChangeText]) => <View key={label} style={styles.fieldGroup}><Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{label}</Text><TextInput accessibilityLabel={label} style={[styles.input, { color: colors.text, borderColor: colors.border }]} value={value} onChangeText={onChangeText} keyboardType="decimal-pad" /></View>)}
        <Text style={{ color: colors.textSecondary, marginBottom: 12 }}>Bottles {formatCurrency(charges.subtotal)} + GST {formatCurrency(charges.gstAmount)} + transport {formatCurrency(charges.transportCost)}</Text>
        <View style={[styles.totalRow, { backgroundColor: colors.primaryLight + '15' }]}>
          <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>Total</Text>
          <Text style={[styles.totalValue, { color: colors.primary }]}>{formatCurrency(total)}</Text>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Notes</Text>
          <TextInput style={[styles.input, styles.notesInput, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text }]} value={notes} onChangeText={setNotes} multiline numberOfLines={3} placeholder="Notes..." placeholderTextColor={colors.textTertiary} />
        </View>

        <TouchableOpacity style={[styles.saveButton, { backgroundColor: colors.primary, opacity: saving ? 0.7 : 1 }]} onPress={handleSave} disabled={saving} activeOpacity={0.85}>
          <MaterialCommunityIcons name="check-circle" size={22} color="#FFF" />
          <Text style={styles.saveText}>{saving ? 'Saving...' : 'Save changes'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.deleteBtn, { borderColor: colors.error }]} onPress={() => setShowDelete(true)} activeOpacity={0.7}>
          <MaterialCommunityIcons name="trash-can-outline" size={20} color={colors.error} />
          <Text style={[styles.deleteText, { color: colors.error }]}>Delete Sale</Text>
        </TouchableOpacity>
        <View style={{ height: 40 }} />
      </ScrollView>
      <ConfirmDialog visible={showDelete} title="Delete Sale" message="This restores the stock and keeps the sale in the operations log." confirmLabel="Delete" destructive icon="trash-can-outline" onConfirm={handleDelete} onCancel={() => setShowDelete(false)} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 }, scrollContent: { padding: 16 },
  dateButton: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 12, borderWidth: 1, gap: 10, marginBottom: 16 },
  dateText: { flex: 1, fontSize: 16, fontWeight: '600' },
  fieldGroup: { marginBottom: 16 }, fieldLabel: { fontSize: 14, fontWeight: '600', marginBottom: 8, marginLeft: 4 },
  input: { borderWidth: 1, borderRadius: 12, padding: 14, fontSize: 16 }, notesInput: { minHeight: 80, textAlignVertical: 'top' },
  rowInputs: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 16 }, halfField: { flexGrow: 1, flexBasis: 135 },
  totalRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', alignItems: 'center', padding: 16, borderRadius: 12, marginBottom: 16 },
  totalLabel: { fontSize: 16, fontWeight: '600' }, totalValue: { fontSize: 22, fontFamily: 'Manrope_800ExtraBold' },
  saveButton: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', padding: 18, borderRadius: 14, gap: 10, marginBottom: 12 },
  saveText: { color: '#FFF', fontSize: 17, fontWeight: '700' },
  deleteBtn: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', padding: 16, borderRadius: 14, borderWidth: 1.5, gap: 8 },
  deleteText: { fontSize: 16, fontWeight: '600' },
  stockIndicator: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -8, marginBottom: 16, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 4, alignSelf: 'flex-start' },
  stockIndicatorText: { fontSize: 12, fontWeight: '600' },
});
