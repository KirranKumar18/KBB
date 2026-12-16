import { usesSharedInventory } from '../services/sharedInventory';
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import DateFieldPicker from '../components/DateFieldPicker';
import { useAppAlert } from '../components/AppAlert';
import { useSQLiteContext } from 'expo-sqlite';
import { useTheme } from '../theme/ThemeContext';
import { useAppStore } from '../store/useAppStore';
import { getAllPreformTypes } from '../database/queries/preformTypeQueries';
import { addStockAdjustment } from '../database/queries/adjustmentQueries';
import { getCurrentStock } from '../database/queries/inventoryQueries';
import { ChipSelector } from '../components';
import { PreformType } from '../types';
import { getToday, formatDate } from '../utils/dateHelpers';

const REASON_OPTIONS = [
  'Physical count mismatch',
  'Damage / Breakage',
  'Return from customer',
  'Return to supplier',
  'Opening stock correction',
  'Other',
];

export default function StockAdjustmentScreen({ navigation }: any) {
  const showAlert = useAppAlert();
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { triggerRefresh } = useAppStore();

  const [preformTypes, setPreformTypes] = useState<PreformType[]>([]);
  const [selectedTypeId, setSelectedTypeId] = useState(0);
  const [quantityDelta, setQuantityDelta] = useState('');
  const [isPositive, setIsPositive] = useState(true);
  const [reason, setReason] = useState('');
  const [customReason, setCustomReason] = useState('');
  const [date, setDate] = useState(getToday());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const types = await getAllPreformTypes(db);
      setPreformTypes(types);
      if (types.length > 0) setSelectedTypeId(types[0].id);
    })();
  }, [db]);

  const handleSave = async () => {
    if (!selectedTypeId) { showAlert('Error', 'Please select a preform size.'); return; }
    const qty = parseFloat(quantityDelta);
    if (!qty || qty <= 0) { showAlert('Error', 'Please enter a valid quantity.'); return; }
    const finalReason = reason === 'Other' ? customReason.trim() : reason;
    if (!finalReason) { showAlert('Error', 'Please select or enter a reason.'); return; }

    setSaving(true);
    try {
      const delta = isPositive ? qty : -qty;
      // Prevent negative stock from adjustments
      if (!isPositive && !usesSharedInventory()) {
        const currentStock = await getCurrentStock(db, selectedTypeId);
        if (qty > currentStock) {
          const typeName = preformTypes.find(t => t.id === selectedTypeId)?.name || 'this item';
          showAlert(
            'Insufficient Stock',
            `You only have ${currentStock} units of ${typeName} in stock. Cannot remove ${qty} units.`
          );
          setSaving(false);
          return;
        }
      }
      await addStockAdjustment(db, selectedTypeId, delta, finalReason, date);
      triggerRefresh();
      navigation.goBack();
    } catch (err) {
      showAlert('Could not save adjustment', err instanceof Error ? err.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={[styles.container, { backgroundColor: colors.background }]} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <Text style={[styles.description, { color: colors.textSecondary }]}>
          Correct the stock count without recording a sale or purchase.
        </Text>

        <ChipSelector items={preformTypes} selectedId={selectedTypeId} onSelect={setSelectedTypeId} label="Item" />

        {/* Add / Remove Toggle */}
        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Adjustment</Text>
        <View style={styles.toggleRow}>
          <TouchableOpacity
            style={[styles.toggleBtn, { backgroundColor: isPositive ? colors.successLight : colors.surfaceElevated, borderColor: isPositive ? colors.success : colors.border }]}
            onPress={() => setIsPositive(true)}
          >
            <MaterialCommunityIcons name="plus-circle" size={20} color={isPositive ? colors.success : colors.textTertiary} />
            <Text style={[styles.toggleText, { color: isPositive ? colors.success : colors.textSecondary }]}>Add</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toggleBtn, { backgroundColor: !isPositive ? colors.errorLight : colors.surfaceElevated, borderColor: !isPositive ? colors.error : colors.border }]}
            onPress={() => setIsPositive(false)}
          >
            <MaterialCommunityIcons name="minus-circle" size={20} color={!isPositive ? colors.error : colors.textTertiary} />
            <Text style={[styles.toggleText, { color: !isPositive ? colors.error : colors.textSecondary }]}>Remove</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Quantity</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text, fontSize: 24, fontWeight: '700', textAlign: 'center' }]}
            value={quantityDelta}
            onChangeText={setQuantityDelta}
            keyboardType="numeric"
            placeholder="0"
            placeholderTextColor={colors.textTertiary}
          />
        </View>

        {/* Reason Selection */}
        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Reason</Text>
        <View style={styles.reasonGrid}>
          {REASON_OPTIONS.map(r => (
            <TouchableOpacity
              key={r}
              style={[styles.reasonChip, { backgroundColor: reason === r ? colors.primary : colors.surfaceElevated, borderColor: reason === r ? colors.primary : colors.border }]}
              onPress={() => setReason(r)}
            >
              <Text style={{ color: reason === r ? '#FFF' : colors.text, fontSize: 13, fontWeight: '600' }}>{r}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {reason === 'Other' && (
          <TextInput
            style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text, marginBottom: 16 }]}
            value={customReason}
            onChangeText={setCustomReason}
            placeholder="Enter reason..."
            placeholderTextColor={colors.textTertiary}
          />
        )}

        <TouchableOpacity style={[styles.dateButton, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => setShowDatePicker(true)}>
          <MaterialCommunityIcons name="calendar" size={20} color={colors.primary} />
          <Text style={[styles.dateText, { color: colors.text }]}>{formatDate(date)}</Text>
        </TouchableOpacity>
        {showDatePicker && <DateFieldPicker value={date} onChange={setDate} onClose={() => setShowDatePicker(false)} />}

        <TouchableOpacity style={[styles.saveButton, { backgroundColor: colors.primary, opacity: saving ? 0.7 : 1 }]} onPress={handleSave} disabled={saving} activeOpacity={0.85}>
          <MaterialCommunityIcons name="check-circle" size={22} color="#FFF" />
          <Text style={styles.saveText}>{saving ? 'Saving...' : 'Save adjustment'}</Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 16 },
  description: { fontSize: 14, lineHeight: 20, marginBottom: 20 },
  fieldGroup: { marginBottom: 16 },
  fieldLabel: { fontSize: 14, fontWeight: '600', marginBottom: 8, marginLeft: 4 },
  input: { borderWidth: 1, borderRadius: 12, padding: 14, fontSize: 16 },
  toggleRow: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  toggleBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 16, borderRadius: 14, borderWidth: 1.5, gap: 8 },
  toggleText: { fontSize: 15, fontWeight: '600' },
  reasonGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  reasonChip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, borderWidth: 1 },
  dateButton: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 12, borderWidth: 1, gap: 10, marginBottom: 20 },
  dateText: { flex: 1, fontSize: 16, fontWeight: '600' },
  saveButton: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', padding: 18, borderRadius: 14, gap: 10 },
  saveText: { color: '#FFF', fontSize: 17, fontWeight: '700' },
});
