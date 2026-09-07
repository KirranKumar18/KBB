import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Platform, Alert, KeyboardAvoidingView } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useSQLiteContext } from 'expo-sqlite';
import { useTheme } from '../theme/ThemeContext';
import { useAppStore } from '../store/useAppStore';
import { getAllPreformTypes } from '../database/queries/preformTypeQueries';
import { getSaleById, updateSale, softDeleteSale } from '../database/queries/salesQueries';
import { getCurrentStock } from '../database/queries/inventoryQueries';
import { ChipSelector, ConfirmDialog } from '../components';
import { PreformType } from '../types';
import { formatDate } from '../utils/dateHelpers';
import { formatCurrency } from '../utils/formatCurrency';

export default function EditSaleScreen({ navigation, route }: any) {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { triggerRefresh } = useAppStore();
  const { saleId } = route.params;

  const [preformTypes, setPreformTypes] = useState<PreformType[]>([]);
  const [preformTypeId, setPreformTypeId] = useState(0);
  const [quantity, setQuantity] = useState('');
  const [rate, setRate] = useState('');
  const [customer, setCustomer] = useState('');
  const [date, setDate] = useState('');
  const [notes, setNotes] = useState('');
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
        setQuantity(String(sale.quantity));
        setRate(String(sale.rate));
        setCustomer(sale.customer);
        setDate(sale.date);
        setNotes(sale.notes);
        setOriginalQuantity(sale.quantity);
        setOriginalTypeId(sale.preform_type_id);
      }
      setLoading(false);
    })();
  }, [db, saleId]);

  // Fetch available stock whenever the selected type changes
  useEffect(() => {
    if (!preformTypeId || loading) return;
    (async () => {
      setLoadingStock(true);
      try {
        const stock = await getCurrentStock(db, preformTypeId);
        // If editing the same type, add back the original quantity (since we're replacing it)
        const adjustedStock = preformTypeId === originalTypeId ? stock + originalQuantity : stock;
        setAvailableStock(adjustedStock);
      } catch (err) {
        console.error('Error fetching stock:', err);
        setAvailableStock(null);
      } finally {
        setLoadingStock(false);
      }
    })();
  }, [db, preformTypeId, loading, originalTypeId, originalQuantity]);

  const total = (parseFloat(quantity) || 0) * (parseFloat(rate) || 0);

  const handleSave = async () => {
    if (!preformTypeId || !quantity || !rate) { Alert.alert('Error', 'Fill in all required fields.'); return; }
    const numQty = parseFloat(quantity) || 0;
    if (availableStock !== null && numQty > availableStock) {
      const typeName = preformTypes.find(t => t.id === preformTypeId)?.name || 'this item';
      Alert.alert(
        'Insufficient Stock',
        `You only have ${availableStock} units of ${typeName} available. Cannot sell ${numQty} units.`
      );
      return;
    }
    setSaving(true);
    try {
      await updateSale(db, saleId, preformTypeId, parseFloat(quantity), parseFloat(rate), customer.trim(), date, notes.trim());
      triggerRefresh();
      navigation.goBack();
    } catch (err) { Alert.alert('Error', 'Failed to update sale.'); } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    await softDeleteSale(db, saleId);
    triggerRefresh();
    setShowDelete(false);
    navigation.goBack();
  };

  if (loading) return <View style={[styles.container, { backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' }]}><Text style={{ color: colors.textSecondary }}>Loading...</Text></View>;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={[styles.container, { backgroundColor: colors.background }]} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <TouchableOpacity style={[styles.dateButton, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => setShowDatePicker(true)}>
          <MaterialCommunityIcons name="calendar" size={20} color={colors.primary} />
          <Text style={[styles.dateText, { color: colors.text }]}>{date ? formatDate(date) : 'Select date'}</Text>
        </TouchableOpacity>
        {showDatePicker && <DateTimePicker value={new Date(date + 'T00:00:00')} mode="date" onChange={(_, d) => { setShowDatePicker(false); if (d) setDate(d.toISOString().split('T')[0]); }} />}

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
              {loadingStock ? 'Checking stock...' : availableStock !== null ? `${availableStock} units available` : 'Stock unavailable'}
            </Text>
          </View>
        )}

        <View style={styles.rowInputs}>
          <View style={styles.halfField}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Quantity</Text>
            <TextInput style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text }]} value={quantity} onChangeText={setQuantity} keyboardType="numeric" placeholder="0" placeholderTextColor={colors.textTertiary} />
          </View>
          <View style={styles.halfField}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Rate (₹/unit)</Text>
            <TextInput style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text }]} value={rate} onChangeText={setRate} keyboardType="numeric" placeholder="0.00" placeholderTextColor={colors.textTertiary} />
          </View>
        </View>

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
          <Text style={styles.saveText}>{saving ? 'Saving...' : 'Update Sale'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.deleteBtn, { borderColor: colors.error }]} onPress={() => setShowDelete(true)} activeOpacity={0.7}>
          <MaterialCommunityIcons name="trash-can-outline" size={20} color={colors.error} />
          <Text style={[styles.deleteText, { color: colors.error }]}>Delete Sale</Text>
        </TouchableOpacity>
        <View style={{ height: 40 }} />
      </ScrollView>
      <ConfirmDialog visible={showDelete} title="Delete Sale" message="This will soft-delete the sale entry." confirmLabel="Delete" destructive icon="trash-can-outline" onConfirm={handleDelete} onCancel={() => setShowDelete(false)} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 }, scrollContent: { padding: 16 },
  dateButton: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 12, borderWidth: 1, gap: 10, marginBottom: 16 },
  dateText: { flex: 1, fontSize: 16, fontWeight: '600' },
  fieldGroup: { marginBottom: 16 }, fieldLabel: { fontSize: 14, fontWeight: '600', marginBottom: 8, marginLeft: 4 },
  input: { borderWidth: 1, borderRadius: 12, padding: 14, fontSize: 16 }, notesInput: { minHeight: 80, textAlignVertical: 'top' },
  rowInputs: { flexDirection: 'row', gap: 12, marginBottom: 16 }, halfField: { flex: 1 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderRadius: 12, marginBottom: 16 },
  totalLabel: { fontSize: 16, fontWeight: '600' }, totalValue: { fontSize: 22, fontWeight: '800' },
  saveButton: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', padding: 18, borderRadius: 14, gap: 10, marginBottom: 12 },
  saveText: { color: '#FFF', fontSize: 17, fontWeight: '700' },
  deleteBtn: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', padding: 16, borderRadius: 14, borderWidth: 1.5, gap: 8 },
  deleteText: { fontSize: 16, fontWeight: '600' },
  stockIndicator: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -8, marginBottom: 16, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 4, alignSelf: 'flex-start' },
  stockIndicatorText: { fontSize: 12, fontWeight: '600' },
});
