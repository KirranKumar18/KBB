import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Platform, Alert, KeyboardAvoidingView,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useSQLiteContext } from 'expo-sqlite';
import { useTheme } from '../theme/ThemeContext';
import { useAppStore } from '../store/useAppStore';
import { getAllPreformTypes } from '../database/queries/preformTypeQueries';
import { addBatchSales } from '../database/queries/salesQueries';
import { getCurrentStock } from '../database/queries/inventoryQueries';
import { PreformType } from '../types';
import { getToday, formatDate } from '../utils/dateHelpers';
import { formatCurrency, formatNumber } from '../utils/formatCurrency';
import { AppHeader } from '../components';
import { getCaseProductConfig } from '../constants/cases';

export default function AddSaleScreen({ navigation }: any) {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { triggerRefresh } = useAppStore();

  const [preformTypes, setPreformTypes] = useState<PreformType[]>([]);
  const [selectedTypeId, setSelectedTypeId] = useState<number>(0);
  const [quantity, setQuantity] = useState('100');
  const [rate, setRate] = useState('2.25');
  const [customer, setCustomer] = useState('');
  const [date, setDate] = useState(getToday());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [availableStock, setAvailableStock] = useState<number | null>(null);
  const [loadingStock, setLoadingStock] = useState(false);

  useEffect(() => {
    (async () => {
      const allTypes = await getAllPreformTypes(db);
      const bottleTypes = allTypes.filter(
        t => t.name.toLowerCase().includes('bottle') && !t.name.toLowerCase().startsWith('label')
      );
      setPreformTypes(bottleTypes);
      if (bottleTypes.length > 0) {
        setSelectedTypeId(bottleTypes[0].id);
      }
    })();
  }, [db]);

  // Fetch available stock whenever the selected type changes
  useEffect(() => {
    if (!selectedTypeId) {
      setAvailableStock(null);
      return;
    }
    (async () => {
      setLoadingStock(true);
      try {
        const stock = await getCurrentStock(db, selectedTypeId);
        setAvailableStock(stock);
      } catch (err) {
        console.error('Error fetching stock:', err);
        setAvailableStock(null);
      } finally {
        setLoadingStock(false);
      }
    })();
  }, [db, selectedTypeId]);

  const numQty = parseFloat(quantity) || 0;
  const numRate = parseFloat(rate) || 0;
  const totalAmount = numQty * numRate;

  const handleStepQty = (delta: number) => {
    const current = parseFloat(quantity) || 0;
    const next = Math.max(1, current + delta);
    setQuantity(next.toString());
  };

  const handleSave = async () => {
    if (!selectedTypeId) {
      Alert.alert('Validation Error', 'Please select a bottle size.');
      return;
    }
    if (numQty <= 0) {
      Alert.alert('Validation Error', 'Please enter a valid quantity greater than 0.');
      return;
    }
    if (numRate <= 0) {
      Alert.alert('Validation Error', 'Please enter a valid rate.');
      return;
    }
    if (availableStock !== null && numQty > availableStock) {
      const typeName = preformTypes.find(t => t.id === selectedTypeId)?.name || 'this item';
      Alert.alert(
        'Insufficient Stock',
        `You only have ${availableStock} units of ${typeName} in stock. Cannot sell ${numQty} units.`
      );
      return;
    }

    setSaving(true);
    try {
      await addBatchSales(
        db,
        [
          {
            preformTypeId: selectedTypeId,
            quantity: numQty,
            rate: numRate,
          },
        ],
        customer.trim(),
        date,
        ''
      );
      triggerRefresh();
      navigation.goBack();
    } catch (err) {
      console.error('Save sale error:', err);
      Alert.alert('Error', 'Failed to save sale entry.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <AppHeader
        title="BOTTLE SALES"
        rightAction={
          <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <MaterialCommunityIcons name="close" size={24} color={colors.textSecondary} />
          </TouchableOpacity>
        }
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Page Title */}
        <View style={styles.titleSection}>
          <Text style={[styles.pageTitle, { color: colors.text }]}>Add Sale</Text>
        </View>

        {/* Bottle Size Selection Chips */}
        <View style={styles.formGroup}>
          <Text style={[styles.fieldLabel, { color: colors.text }]}>Bottle Size</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
            {preformTypes.map((type) => {
              const isSelected = selectedTypeId === type.id;
              return (
                <TouchableOpacity
                  key={type.id}
                  style={[
                    styles.sizeChip,
                    {
                      backgroundColor: isSelected ? colors.primary : colors.surfaceElevated,
                      borderColor: isSelected ? colors.primary : colors.border,
                    },
                  ]}
                  onPress={() => setSelectedTypeId(type.id)}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.sizeChipText,
                      { color: isSelected ? '#FFFFFF' : colors.text },
                    ]}
                  >
                    {type.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          {/* Available stock indicator */}
          {selectedTypeId > 0 && (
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
                {loadingStock ? 'Checking stock...' : availableStock !== null ? (() => {
                  const selType = preformTypes.find(t => t.id === selectedTypeId);
                  const cfg = selType ? getCaseProductConfig(selType.name) : undefined;
                  if (cfg) {
                    const cases = Math.floor(availableStock / cfg.bottlesPerCase);
                    return `${formatNumber(cases)} cases in stock`;
                  }
                  return `${formatNumber(availableStock)} units in stock`;
                })() : 'Stock unavailable'}
              </Text>
            </View>
          )}
        </View>

        {/* Quantity Stepper */}
        <View style={styles.formGroup}>
          <Text style={[styles.fieldLabel, { color: colors.text }]}>Quantity</Text>
          <View style={[styles.stepperContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => handleStepQty(-10)}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="minus" size={20} color={colors.text} />
            </TouchableOpacity>

            <TextInput
              style={[styles.stepperInput, { color: colors.text }]}
              keyboardType="numeric"
              value={quantity}
              onChangeText={setQuantity}
              placeholder="1"
              placeholderTextColor={colors.textTertiary}
            />

            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => handleStepQty(10)}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="plus" size={20} color={colors.text} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Rate Input */}
        <View style={styles.formGroup}>
          <Text style={[styles.fieldLabel, { color: colors.text }]}>Rate (per unit)</Text>
          <View style={[styles.inputBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.currencyPrefix, { color: colors.textSecondary }]}>₹</Text>
            <TextInput
              style={[styles.textInput, { color: colors.text }]}
              keyboardType="decimal-pad"
              value={rate}
              onChangeText={setRate}
              placeholder="0.00"
              placeholderTextColor={colors.textTertiary}
            />
          </View>
        </View>

        {/* Auto-Calculated Total (Stitch Cobalt Accent) */}
        <View style={[styles.totalCard, { borderTopColor: colors.borderLight }]}>
          <View>
            <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>Total</Text>
          </View>
          <View style={styles.totalAmountRow}>
            <Text style={[styles.totalAmount, { color: colors.accent }]}>
              {formatCurrency(totalAmount)}
            </Text>
          </View>
        </View>

        {/* Customer & Transaction Details */}
        <View style={styles.detailsSection}>
          <Text style={[styles.detailsTitle, { color: colors.textSecondary }]}>TRANSACTION DETAILS</Text>

          {/* Date Picker */}
          <TouchableOpacity
            style={[styles.inputBox, { backgroundColor: colors.card, borderColor: colors.border, marginBottom: 12 }]}
            onPress={() => setShowDatePicker(true)}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons name="calendar" size={18} color={colors.primary} />
            <Text style={[styles.dateText, { color: colors.text }]}>{formatDate(date)}</Text>
            <MaterialCommunityIcons name="chevron-down" size={18} color={colors.textTertiary} />
          </TouchableOpacity>

          {showDatePicker && (
            <DateTimePicker
              value={new Date(date)}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={(_, selectedDate) => {
                setShowDatePicker(false);
                if (selectedDate) setDate(selectedDate.toISOString().split('T')[0]);
              }}
            />
          )}

          {/* Customer */}
          <View style={[styles.inputBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <MaterialCommunityIcons name="account-outline" size={18} color={colors.textSecondary} />
            <TextInput
              style={[styles.textInput, { color: colors.text }]}
              placeholder="Customer name (optional)"
              placeholderTextColor={colors.textTertiary}
              value={customer}
              onChangeText={setCustomer}
            />
          </View>
        </View>

        {/* Primary Action Button */}
        <TouchableOpacity
          style={[styles.submitButton, { backgroundColor: colors.primary, opacity: saving ? 0.7 : 1 }]}
          onPress={handleSave}
          disabled={saving}
          activeOpacity={0.85}
        >
          <MaterialCommunityIcons name="point-of-sale" size={20} color="#FFFFFF" />
          <Text style={styles.submitButtonText}>
            {saving ? 'RECORDING...' : 'ADD SALE'}
          </Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  titleSection: {
    marginBottom: 20,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  pageSubtitle: {
    fontSize: 13,
    fontWeight: '500',
    marginTop: 2,
  },
  formGroup: {
    marginBottom: 20,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  chipScroll: {
    flexDirection: 'row',
    gap: 8,
  },
  sizeChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: 4,
    minWidth: 72,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sizeChipText: {
    fontSize: 14,
    fontWeight: '600',
  },
  stockIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 4,
    alignSelf: 'flex-start',
  },
  stockIndicatorText: {
    fontSize: 12,
    fontWeight: '600',
  },
  // Stepper Container
  stepperContainer: {
    borderWidth: 1,
    borderRadius: 4,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepBtn: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperInput: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  inputBox: {
    height: 48,
    borderWidth: 1,
    borderRadius: 4,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 10,
  },
  currencyPrefix: {
    fontSize: 16,
    fontWeight: '700',
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
  },
  dateText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  // Total Card
  totalCard: {
    borderTopWidth: 1,
    paddingTop: 16,
    marginBottom: 24,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  totalLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  totalSub: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  totalAmountRow: {
    alignItems: 'flex-end',
  },
  totalAmount: {
    fontSize: 28,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  // Details Section
  detailsSection: {
    marginBottom: 24,
  },
  detailsTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  submitButton: {
    height: 50,
    borderRadius: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
});
