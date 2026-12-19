import CapProducerChoice from '../components/CapProducerChoice';
import { CAP_SUPPLIERS } from '../constants/capSuppliers';
import { isFinishedBottle } from '../utils/materials';
import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Platform, KeyboardAvoidingView,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import DateFieldPicker from '../components/DateFieldPicker';
import { useAppAlert } from '../components/AppAlert';
import { useSQLiteContext } from 'expo-sqlite';
import { useTheme } from '../theme/ThemeContext';
import { useAppStore } from '../store/useAppStore';
import { getAllPreformTypes } from '../database/queries/preformTypeQueries';
import { getPurchaseById, updatePurchase, softDeletePurchase } from '../database/queries/purchaseQueries';
import { ChipSelector, ConfirmDialog } from '../components';
import { PreformType } from '../types';
import { formatDate } from '../utils/dateHelpers';
import { formatCurrency } from '../utils/formatCurrency';
import { getVarietyWeightInGrams } from '../constants/rawMaterials';

export default function EditPurchaseScreen({ navigation, route }: any) {
  const showAlert = useAppAlert();
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { triggerRefresh } = useAppStore();
  const { purchaseId } = route.params;

  const [preformTypes, setPreformTypes] = useState<PreformType[]>([]);
  const [preformTypeId, setPreformTypeId] = useState(0);
  const [quantity, setQuantity] = useState('');
  const [rate, setRate] = useState('');
  const [supplier, setSupplier] = useState('');
  const [date, setDate] = useState('');
  const [notes, setNotes] = useState('');
  const [capProducer, setCapProducer] = useState(0);
  const [capBoxes, setCapBoxes] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const types = await getAllPreformTypes(db);
      setPreformTypes(types.filter(type => !isFinishedBottle(type.name)));
      const purchase = await getPurchaseById(db, purchaseId);
      if (purchase) {
        setPreformTypeId(purchase.preform_type_id);
        const capMatch = purchase.notes.match(/Cap boxes: [\d.]+ @ (5000|5500) pieces\/box/);
        const pack = capMatch ? Number(capMatch[1]) : 1;
        setCapBoxes(!!capMatch);
        setCapProducer(pack === 5500 ? 1 : 0);
        setQuantity(String(purchase.quantity / pack));
        setRate(String(purchase.rate * pack));
        setSupplier(purchase.supplier);
        setDate(purchase.date);
        setNotes(purchase.notes);
      }
      setLoading(false);
    })();
  }, [db, purchaseId]);

  const numQty = Number(quantity);
  const numRate = Number(rate);
  const total = numQty * numRate;
  const capSupplier = CAP_SUPPLIERS[capProducer];
  const capPack = capBoxes ? capSupplier.piecesPerBox : 1;

  const selectedType = preformTypes.find((t) => t.id === preformTypeId);
  const isPreform = selectedType?.name.toLowerCase().startsWith('preform');
  const varietyWeight = isPreform && selectedType ? getVarietyWeightInGrams(selectedType.name) : 0;
  const bulkKgEquiv = varietyWeight > 0 && numQty > 0 ? (numQty * varietyWeight) / 1000 : 0;

  const handleSave = async () => {
    if (!preformTypeId || !Number.isFinite(numQty) || numQty <= 0 || !Number.isFinite(numRate) || numRate <= 0 || !Number.isFinite(total)) {
      showAlert('Invalid Purchase', 'Select an item and enter a positive quantity and rate.');
      return;
    }
    if (capBoxes && !Number.isSafeInteger(numQty)) { showAlert('Invalid boxes', 'Enter a whole number of boxes.'); return; }
    setSaving(true);
    try {
      await updatePurchase(db, purchaseId, preformTypeId, numQty * capPack, numRate / capPack, capBoxes ? capSupplier.name : supplier.trim(), date, capBoxes ? notes.replace(/Cap boxes: [\d.]+ @ (5000|5500) pieces\/box/, `Cap boxes: ${numQty} @ ${capPack} pieces/box`) : notes.trim());
      triggerRefresh();
      navigation.goBack();
    } catch (err) {
      showAlert('Could not save purchase', err instanceof Error ? err.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      await softDeletePurchase(db, purchaseId);
      triggerRefresh();
      setShowDelete(false);
      navigation.goBack();
    } catch (err) {
      showAlert('Could not delete purchase', err instanceof Error ? err.message : 'Please try again.');
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={{ color: colors.textSecondary }}>Loading...</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={[styles.container, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <TouchableOpacity
          style={[styles.dateButton, { backgroundColor: colors.card, borderColor: colors.border }]}
          onPress={() => setShowDatePicker(true)}
        >
          <MaterialCommunityIcons name="calendar" size={20} color={colors.primary} />
          <Text style={[styles.dateText, { color: colors.text }]}>{date ? formatDate(date) : 'Select date'}</Text>
        </TouchableOpacity>
        {showDatePicker && (
          <DateFieldPicker value={date} onChange={setDate} onClose={() => setShowDatePicker(false)} />
        )}

        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Supplier</Text>
          <TextInput style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text }]} value={supplier} onChangeText={setSupplier} placeholder="Supplier name" placeholderTextColor={colors.textTertiary} />
        </View>

        <ChipSelector items={preformTypes} selectedId={preformTypeId} onSelect={setPreformTypeId} label="Item / Specification" />

        {isPreform && (
          <View style={[styles.preformNotice, { backgroundColor: colors.primaryLight + '15', borderColor: colors.primary + '35' }]}>
            <MaterialCommunityIcons name="calculator-variant-outline" size={18} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.preformNoticeTitle, { color: colors.primary }]}>
                Preform Purchase Breakdown
              </Text>
              <Text style={[styles.preformNoticeDesc, { color: colors.textSecondary }]}>
                {varietyWeight}g variety • Quantity is in pieces (Nos) • Rate is Final Rate per piece (₹/pc).
                {bulkKgEquiv > 0 ? `\nEquivalent Bulk Weight: ~${bulkKgEquiv.toLocaleString()} kg` : ''}
              </Text>
            </View>
          </View>
        )}

        {capBoxes && <CapProducerChoice selected={capProducer} onSelect={setCapProducer} />}
        <View style={styles.rowInputs}>
          <View style={styles.halfField}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
              {capBoxes ? 'Quantity (boxes)' : isPreform ? 'Quantity (Pieces)' : 'Quantity'}
            </Text>
            <TextInput style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text }]} value={quantity} onChangeText={setQuantity} keyboardType="numeric" placeholder="0" placeholderTextColor={colors.textTertiary} />
          </View>
          <View style={styles.halfField}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
              {capBoxes ? 'Price per box (₹)' : isPreform ? 'Final Rate (₹/pc)' : 'Rate (₹/unit)'}
            </Text>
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
          <Text style={styles.saveText}>{saving ? 'Saving...' : 'Save changes'}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.deleteBtn, { borderColor: colors.error }]} onPress={() => setShowDelete(true)} activeOpacity={0.7}>
          <MaterialCommunityIcons name="trash-can-outline" size={20} color={colors.error} />
          <Text style={[styles.deleteText, { color: colors.error }]}>Delete Purchase</Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>

      <ConfirmDialog visible={showDelete} title="Delete Purchase" message="This removes the purchase from stock and keeps it in the operations log." confirmLabel="Delete" destructive icon="trash-can-outline" onConfirm={handleDelete} onCancel={() => setShowDelete(false)} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 16 },
  dateButton: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 12, borderWidth: 1, gap: 10, marginBottom: 16 },
  dateText: { flex: 1, fontSize: 16, fontWeight: '600' },
  fieldGroup: { marginBottom: 16 },
  fieldLabel: { fontSize: 14, fontWeight: '600', marginBottom: 8, marginLeft: 4 },
  input: { borderWidth: 1, borderRadius: 12, padding: 14, fontSize: 16 },
  notesInput: { minHeight: 80, textAlignVertical: 'top' },
  rowInputs: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 16 },
  halfField: { flexGrow: 1, flexBasis: 135 },
  totalRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', alignItems: 'center', padding: 16, borderRadius: 12, marginBottom: 16 },
  totalLabel: { fontSize: 16, fontWeight: '600' },
  totalValue: { fontSize: 22, fontFamily: 'Manrope_800ExtraBold' },
  saveButton: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', padding: 18, borderRadius: 14, gap: 10, marginBottom: 12 },
  saveText: { color: '#FFF', fontSize: 17, fontWeight: '700' },
  deleteBtn: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', padding: 16, borderRadius: 14, borderWidth: 1.5, gap: 8 },
  deleteText: { fontSize: 16, fontWeight: '600' },
  preformNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 16,
  },
  preformNoticeTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 2,
  },
  preformNoticeDesc: {
    fontSize: 12,
    lineHeight: 17,
  },
});
