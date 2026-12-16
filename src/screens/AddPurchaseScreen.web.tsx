import TransactionFormLayout from '../components/TransactionFormLayout';
import { purchaseSelection } from '../utils/materials';
import { usesSharedInventory } from '../services/sharedInventory';
import { addPreformType } from '../database/queries/preformTypeQueries';
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import DateFieldPicker from '../components/DateFieldPicker';
import { useAppAlert } from '../components/AppAlert';
import { useSQLiteContext } from 'expo-sqlite';
import { useTheme } from '../theme/ThemeContext';
import { useAppStore } from '../store/useAppStore';
import { getAllPreformTypes } from '../database/queries/preformTypeQueries';
import { addBatchPurchases } from '../database/queries/purchaseQueries';
import { ensureRawMaterialsSeeded } from '../database/migrations';
import { PreformType } from '../types';
import { getToday, formatDate } from '../utils/dateHelpers';
import { formatCurrency } from '../utils/formatCurrency';
import { AppHeader, ItemSelectModal } from '../components';
import {
  RAW_MATERIALS,
  RawMaterialDefinition,
  formatVariantDbName,
  getVarietyWeightInGrams,
  calculatePreformCount,
} from '../constants/rawMaterials';

export default function AddPurchaseScreen({ navigation, route }: any) {
  const showAlert = useAppAlert();
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { triggerRefresh } = useAppStore();

  const [preformTypes, setPreformTypes] = useState<PreformType[]>([]);
  const [selectedMaterial, setSelectedMaterial] = useState<RawMaterialDefinition>(RAW_MATERIALS[0]);
  const [selectedVariety, setSelectedVariety] = useState<string>(RAW_MATERIALS[0].varieties[0]);

  // General material quantity & rate
  const [quantity, setQuantity] = useState<string>('100');
  const [rate, setRate] = useState<string>('12.50');
  const [rateBasis, setRateBasis] = useState<'unit' | 'hundred'>('unit');

  // Dedicated Preform Bulk Purchase state:
  // Preforms are purchased in bulk by weight (e.g. 1000 kg at ₹178/kg).
  // Rate is per kg. Per-piece rate is derived for inventory storage.
  const [preformBulkKg, setPreformBulkKg] = useState<string>('1000');
  const [preformRatePerKg, setPreformRatePerKg] = useState<string>('178');
  const [preformTotalAmount, setPreformTotalAmount] = useState<string>('178000');
  const [preformRateInputMode, setPreformRateInputMode] = useState<'rate' | 'total'>('rate');

  const [supplier, setSupplier] = useState('');
  const [notes, setNotes] = useState('');
  const [date, setDate] = useState(getToday());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [saving, setSaving] = useState(false);

  // Load and seed raw materials
  useEffect(() => {
    (async () => {
      try {
        if (!usesSharedInventory()) await ensureRawMaterialsSeeded(db);
        const types = await getAllPreformTypes(db);
        setPreformTypes(types);
      } catch (err) {
        console.error('Error loading inventory types:', err);
      }
    })();
  }, [db]);

  const isPreform = selectedMaterial.id === 'preform';
  const preformVarietyWeight = isPreform ? getVarietyWeightInGrams(selectedVariety) : 0;
  const numPreformBulkKg = Number(preformBulkKg);
  const preformCount = isPreform ? calculatePreformCount(numPreformBulkKg, preformVarietyWeight) : 0;
  const bill = preformRateInputMode === 'total'
    ? Number(preformTotalAmount)
    : numPreformBulkKg * Number(preformRatePerKg);
  const preformTotal = Number.isFinite(bill) ? Number(bill.toFixed(2)) : 0;
  const numPreformRatePerKg = numPreformBulkKg > 0 ? preformTotal / numPreformBulkKg : 0;
  const preformPerPieceRate = preformCount > 0 ? preformTotal / preformCount : 0;

  // General raw materials calculations
  const numQty = Number(quantity) || 0;
  const numRate = Number(rate) || 0;
  const effectiveUnitRate = rateBasis === 'hundred' ? numRate / 100 : numRate;
  const generalTotalAmount = numQty * effectiveUnitRate;

  // Effective values for current transaction
  const effectiveQuantity = isPreform ? preformCount : numQty;
  const effectiveRate = isPreform ? preformPerPieceRate : effectiveUnitRate;
  const totalAmount = isPreform ? preformTotal : generalTotalAmount;

  const handleStepPreformKg = (delta: number) => {
    const current = Number.isFinite(numPreformBulkKg) ? numPreformBulkKg : 0;
    setPreformBulkKg(String(Math.max(0, current + delta)));
  };

  const changePreformPricingMode = (mode: 'rate' | 'total') => {
    if (mode === preformRateInputMode) return;
    if (mode === 'total') {
      setPreformTotalAmount(preformTotal > 0 ? preformTotal.toFixed(2) : '');
    } else {
      setPreformRatePerKg(numPreformRatePerKg > 0 ? String(numPreformRatePerKg) : '');
    }
    setPreformRateInputMode(mode);
  };

  // When material changes, update variety and default step size
  const handleSelectMaterial = (material: RawMaterialDefinition) => {
    setSelectedMaterial(material);
    setSelectedVariety(material.varieties[0]);
    if (material.id === 'preform') {
      setPreformBulkKg('1000');
      setPreformRatePerKg('178');
      setPreformTotalAmount('178000');
      setPreformRateInputMode('rate');
    } else if (material.unit === 'Nos') {
      setQuantity('1000');
      setRateBasis('hundred');
      setRate('25.00');
    } else if (material.unit === 'Ltr') {
      setQuantity('20');
      setRateBasis('unit');
      setRate('150.00');
    } else {
      // Kg
      setQuantity('100');
      setRateBasis('unit');
      setRate('45.00');
    }
  };

  useEffect(() => {
    let active = true;
    const select = async () => {
      const type = route.params?.preformTypeId
        ? await db.getFirstAsync<{ name: string }>('SELECT name FROM preform_types WHERE id=?', route.params.preformTypeId)
        : null;
      const selection = purchaseSelection(type?.name ?? route.params?.materialName);
      if (active && selection) { handleSelectMaterial(selection.material); setSelectedVariety(selection.variety); }
    };
    void select().catch(() => showAlert('Could not select material', 'Choose the material manually.'));
    return () => { active = false; };
  }, [db, route.params?.preformTypeId, route.params?.materialName]);

  const handleStepQty = (delta: number) => {
    const current = parseFloat(quantity) || 0;
    const next = Math.max(0, current + delta);
    setQuantity(next.toString());
  };

  const handleSave = async () => {
    if (isPreform) {
      if (!Number.isFinite(numPreformBulkKg) || numPreformBulkKg <= 0) {
        showAlert('Validation Error', 'Please enter a valid bulk preform weight in Kg (e.g. 1000 kg).');
        return;
      }
      if (!Number.isSafeInteger(preformCount) || preformCount <= 0) {
        showAlert('Validation Error', 'Calculated piece count must be greater than 0.');
        return;
      }
      if (preformTotal <= 0) {
        showAlert('Validation Error', preformRateInputMode === 'total' ? 'Enter a positive bill total.' : 'Enter a positive rate per kg.');
        return;
      }
    } else {
      if (!Number.isFinite(numQty) || numQty <= 0) {
        showAlert('Validation Error', `Please enter a valid quantity in ${selectedMaterial.unit}.`);
        return;
      }
      if (!Number.isFinite(numRate) || numRate <= 0 || !Number.isFinite(generalTotalAmount)) {
        showAlert('Validation Error', 'Please enter a valid purchase rate.');
        return;
      }
    }

    const targetDbName = formatVariantDbName(selectedMaterial, selectedVariety);

    // Find or create matching preform_types ID
    let targetType = preformTypes.find(
      (t) => t.name.toLowerCase() === targetDbName.toLowerCase()
    );

    setSaving(true);
    try {
      let typeId: number;
      const targetUnit = isPreform ? 'Nos' : selectedMaterial.unit;

      if (targetType) {
        typeId = targetType.id;
      } else {
        // Query DB directly
        const row = await db.getFirstAsync<{ id: number }>(
          'SELECT id FROM preform_types WHERE name = ?',
          [targetDbName]
        );
        if (row) {
          typeId = row.id;
        } else {
          // Insert if missing
          typeId = await addPreformType(db, targetDbName, targetUnit);
        }
      }

      const saveNotes = isPreform
        ? (notes.trim() ? `${notes.trim()} (Bulk: ${preformBulkKg}kg @ ${selectedVariety})` : `Bulk: ${preformBulkKg}kg @ ${selectedVariety}`)
        : notes.trim();

      await addBatchPurchases(
        db,
        [
          {
            preformTypeId: typeId,
            quantity: effectiveQuantity,
            rate: effectiveRate,
          },
        ],
        supplier.trim(),
        date,
        saveNotes
      );

      triggerRefresh();
      navigation.goBack();
    } catch (err) {
      console.error('Save purchase error:', err);
      showAlert('Could not save purchase', err instanceof Error ? err.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >

      <ScrollView
        contentContainerStyle={[styles.scrollContent, Platform.OS === 'web' && { padding: 0, paddingBottom: 24 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <TransactionFormLayout bill={{
          kind: 'purchase', date, party: supplier, notes,
          lines: [{ name: formatVariantDbName(selectedMaterial, selectedVariety),
            quantity: isPreform ? numPreformBulkKg : numQty,
            unit: isPreform ? 'kg' : selectedMaterial.unit,
            rate: isPreform ? numPreformRatePerKg : effectiveUnitRate,
            amount: totalAmount,
            detail: isPreform ? `${Number.isFinite(preformCount) ? preformCount.toLocaleString('en-IN') : '—'} estimated pieces · ${selectedVariety} each` : rateBasis === 'hundred' ? `${formatCurrency(numRate)} per 100 ${selectedMaterial.unit}` : undefined,
          }], total: totalAmount,
        }}>
        {/* 1. Item <select> Dropdown */}
        <ItemSelectModal
          selectedMaterial={selectedMaterial}
          onSelectMaterial={handleSelectMaterial}
          label="Raw material"
        />

        {/* 2. Variety Selection */}
        <View style={styles.formGroup}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.fieldLabel, { color: colors.text }]}>
              Variety
            </Text>
          </View>

          {selectedMaterial.hasMultipleVarieties ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.varietyChipScroll}
            >
              {selectedMaterial.varieties.map((variety) => {
                const isSelected = selectedVariety === variety;
                return (
                  <TouchableOpacity
                    key={variety}
                    style={[
                      styles.varietyChip,
                      {
                        backgroundColor: isSelected ? colors.primary : colors.surfaceElevated,
                        borderColor: isSelected ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => setSelectedVariety(variety)}
                    activeOpacity={0.75}
                  >
                    {isSelected && (
                      <MaterialCommunityIcons
                        name="check"
                        size={16}
                        color="#FFFFFF"
                        style={{ marginRight: 4 }}
                      />
                    )}
                    <Text
                      style={[
                        styles.varietyChipText,
                        { color: isSelected ? '#FFFFFF' : colors.text },
                      ]}
                    >
                      {variety}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          ) : (
            <View
              style={[
                styles.singleVarietyCard,
                { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
              ]}
            >
              <MaterialCommunityIcons
                name="check-decagram-outline"
                size={20}
                color={colors.primary}
              />
              <View style={styles.singleVarietyTextCol}>
                <Text style={[styles.singleVarietyTitle, { color: colors.text }]}>
                  Standard Variety
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* ── Preform Bulk Weight & Calculated Piece Count Section ── */}
        {isPreform ? (
          <>
            {/* Weight (kg) */}
            <View style={styles.formGroup}>
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.fieldLabel, { color: colors.text }]}>
                  Weight (kg)
                </Text>
              </View>

              <View
                style={[
                  styles.stepperContainer,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >

                <View style={styles.stepperInner}>
                  <View style={styles.stepperControls}>
                    <TouchableOpacity
                      style={[
                        styles.stepBtn,
                        { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                      ]}
                      onPress={() => handleStepPreformKg(-100)}
                      activeOpacity={0.7}
                    >
                      <MaterialCommunityIcons name="minus" size={20} color={colors.text} />
                    </TouchableOpacity>

                    <View
                      style={[
                        styles.stepperInputWrapper,
                        { backgroundColor: colors.card, borderColor: colors.border },
                      ]}
                    >
                      <TextInput
                        style={[styles.stepperInput, { color: colors.text }]}
                        keyboardType="numeric"
                        value={preformBulkKg}
                        onChangeText={setPreformBulkKg}
                        placeholder="1000"
                        placeholderTextColor={colors.textTertiary}
                      />
                      <View
                        style={[
                          styles.inputUnitTag,
                          { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                        ]}
                      >
                        <Text style={[styles.inputUnitText, { color: colors.primary }]}>
                          Kg
                        </Text>
                      </View>
                    </View>

                    <TouchableOpacity
                      style={[
                        styles.stepBtn,
                        { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                      ]}
                      onPress={() => handleStepPreformKg(100)}
                      activeOpacity={0.7}
                    >
                      <MaterialCommunityIcons name="plus" size={20} color={colors.text} />
                    </TouchableOpacity>
                  </View>

                  {/* Quick Increment Presets for Bulk Kg */}
                  <View style={styles.presetRow}>
                    {[-500, -100, 100, 500, 1000].map((delta, i) => (
                      <TouchableOpacity
                        key={i}
                        style={[
                          styles.presetBtn,
                          { backgroundColor: colors.surfaceElevated, borderColor: colors.borderLight },
                        ]}
                        onPress={() => handleStepPreformKg(delta)}
                        activeOpacity={0.7}
                      >
                        <Text style={[styles.presetBtnText, { color: colors.textSecondary }]}>
                          {delta > 0 ? `+${delta}` : delta} kg
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </View>
            </View>

            {/* 4. Calculated Piece Count Banner Card (Formula) */}
            <View
              style={[
                styles.preformCountCard,
                { backgroundColor: colors.primaryLight + '12', borderColor: colors.primary + '35' },
              ]}
            >
              <Text style={{ color: colors.textSecondary, fontSize: 15 }}>
                Estimated pieces
              </Text>
              <Text style={[styles.preformCountNumber, { color: colors.text }]}>
                {preformCount.toLocaleString('en-IN')}
              </Text>
            </View>

            {/* 5. Final Rate (₹ per piece) */}
            <View style={styles.formGroup}>
              <View style={styles.rateHeaderRow}>
                <View>
                  <Text style={[styles.fieldLabel, { color: colors.text }]}>
                    Price
                  </Text>
                </View>

                {/* Rate Mode Switcher */}
                <View style={styles.basisToggle}>
                  <TouchableOpacity
                    style={[
                      styles.basisBtn,
                      preformRateInputMode === 'rate' && {
                        backgroundColor: colors.primary,
                        borderColor: colors.primary,
                      },
                    ]}
                    onPress={() => changePreformPricingMode('rate')}
                  >
                    <Text
                      style={[
                        styles.basisBtnText,
                        { color: preformRateInputMode === 'rate' ? '#FFFFFF' : colors.textSecondary },
                      ]}
                    >
                      Per kg
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.basisBtn,
                      preformRateInputMode === 'total' && {
                        backgroundColor: colors.primary,
                        borderColor: colors.primary,
                      },
                    ]}
                    onPress={() => changePreformPricingMode('total')}
                  >
                    <Text
                      style={[
                        styles.basisBtnText,
                        { color: preformRateInputMode === 'total' ? '#FFFFFF' : colors.textSecondary },
                      ]}
                    >
                      Bill total (₹)
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {preformRateInputMode === 'rate' ? (
                <View style={[styles.inputBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Text style={[styles.currencyPrefix, { color: colors.textSecondary }]}>₹</Text>
                  <TextInput
                    style={[styles.textInput, { color: colors.text }]}
                    keyboardType="decimal-pad"
                    value={preformRatePerKg}
                    onChangeText={setPreformRatePerKg}
                    placeholder="178"
                    placeholderTextColor={colors.textTertiary}
                  />
                  <Text style={[styles.rateUnitSuffix, { color: colors.textTertiary }]}>
                    / kg
                  </Text>
                </View>
              ) : (
                <View style={[styles.inputBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Text style={[styles.currencyPrefix, { color: colors.textSecondary }]}>₹</Text>
                  <TextInput
                    style={[styles.textInput, { color: colors.text }]}
                    keyboardType="decimal-pad"
                    value={preformTotalAmount}
                    onChangeText={setPreformTotalAmount}
                    placeholder="125000"
                    placeholderTextColor={colors.textTertiary}
                  />
                  <Text style={[styles.rateUnitSuffix, { color: colors.textTertiary }]}>
                    Bill total
                  </Text>
                </View>
              )}

              {preformRateInputMode === 'total' && (
                <Text style={[styles.rateSyncInfoText, { color: colors.textSecondary }]}>
                  ₹{numPreformRatePerKg.toFixed(2)} per kg
                </Text>
              )}
            </View>
          </>
        ) : (
          /* ── Standard Raw Material Inputs (Caps, Labels, Shrink Roll, Gum, Ink, Solvent) ── */
          <>
            {/* Quantity in Standard Units */}
            <View style={styles.formGroup}>
              <Text style={[styles.fieldLabel, { color: colors.text }]}>
                Quantity ({selectedMaterial.unit})
              </Text>

              <View
                style={[
                  styles.stepperContainer,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >

                <View style={styles.stepperInner}>
                  <View style={styles.stepperControls}>
                    <TouchableOpacity
                      style={[
                        styles.stepBtn,
                        { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                      ]}
                      onPress={() => handleStepQty(-selectedMaterial.stepDelta)}
                      activeOpacity={0.7}
                    >
                      <MaterialCommunityIcons name="minus" size={20} color={colors.text} />
                    </TouchableOpacity>

                    <View
                      style={[
                        styles.stepperInputWrapper,
                        { backgroundColor: colors.card, borderColor: colors.border },
                      ]}
                    >
                      <TextInput
                        style={[styles.stepperInput, { color: colors.text }]}
                        keyboardType="numeric"
                        value={quantity}
                        onChangeText={setQuantity}
                        placeholder="0"
                        placeholderTextColor={colors.textTertiary}
                      />
                      <View
                        style={[
                          styles.inputUnitTag,
                          { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                        ]}
                      >
                        <Text style={[styles.inputUnitText, { color: colors.primary }]}>
                          {selectedMaterial.unit}
                        </Text>
                      </View>
                    </View>

                    <TouchableOpacity
                      style={[
                        styles.stepBtn,
                        { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                      ]}
                      onPress={() => handleStepQty(selectedMaterial.stepDelta)}
                      activeOpacity={0.7}
                    >
                      <MaterialCommunityIcons name="plus" size={20} color={colors.text} />
                    </TouchableOpacity>
                  </View>

                  {/* Quick Increment Presets */}
                  <View style={styles.presetRow}>
                    {[-selectedMaterial.stepDelta * 2, selectedMaterial.stepDelta, selectedMaterial.stepDelta * 2, selectedMaterial.stepDelta * 5].map((delta, i) => (
                      <TouchableOpacity
                        key={i}
                        style={[
                          styles.presetBtn,
                          { backgroundColor: colors.surfaceElevated, borderColor: colors.borderLight },
                        ]}
                        onPress={() => handleStepQty(delta)}
                        activeOpacity={0.7}
                      >
                        <Text style={[styles.presetBtnText, { color: colors.textSecondary }]}>
                          {delta > 0 ? `+${delta}` : delta} {selectedMaterial.unit}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </View>
            </View>

            {/* 4. Purchase Rate Input */}
            <View style={styles.formGroup}>
              <View style={styles.rateHeaderRow}>
                <Text style={[styles.fieldLabel, { color: colors.text }]}>
                  Rate (₹ per {rateBasis === 'hundred' ? `100 ${selectedMaterial.unit}` : selectedMaterial.unit})
                </Text>

                {selectedMaterial.unit === 'Nos' && (
                  <View style={styles.basisToggle}>
                    <TouchableOpacity
                      style={[
                        styles.basisBtn,
                        rateBasis === 'hundred' && {
                          backgroundColor: colors.primary,
                          borderColor: colors.primary,
                        },
                      ]}
                      onPress={() => setRateBasis('hundred')}
                    >
                      <Text
                        style={[
                          styles.basisBtnText,
                          { color: rateBasis === 'hundred' ? '#FFFFFF' : colors.textSecondary },
                        ]}
                      >
                        /100 Nos
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.basisBtn,
                        rateBasis === 'unit' && {
                          backgroundColor: colors.primary,
                          borderColor: colors.primary,
                        },
                      ]}
                      onPress={() => setRateBasis('unit')}
                    >
                      <Text
                        style={[
                          styles.basisBtnText,
                          { color: rateBasis === 'unit' ? '#FFFFFF' : colors.textSecondary },
                        ]}
                      >
                        /1 No
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>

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
                <Text style={[styles.rateUnitSuffix, { color: colors.textTertiary }]}>
                  / {rateBasis === 'hundred' ? `100 ${selectedMaterial.unit}` : selectedMaterial.unit}
                </Text>
              </View>
            </View>
          </>
        )}

        {Platform.OS !== 'web' && <>
        {/* ── Calculation Breakdown Card ── */}
        <View
          style={[
            styles.calcCard,
            { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
          ]}
        >
          <View style={styles.calcHeaderRow}>
            <Text style={[styles.calcLabel, { color: colors.textSecondary }]}>
              Estimated cost
            </Text>
            <View style={[styles.itemPill, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.itemPillText, { color: colors.primary }]}>
                {formatVariantDbName(selectedMaterial, selectedVariety)}
              </Text>
            </View>
          </View>

          <View style={styles.calcRow}>
            <Text style={[styles.calcTotal, { color: colors.primary }]}>
              {formatCurrency(totalAmount)}
            </Text>
          </View>
        </View>

        </>}
        {/* ── Transaction Details (Date, Supplier, Notes) ── */}
        <View style={styles.detailsSection}>
          <Text style={[styles.detailsTitle, { color: colors.textSecondary }]}>
            Purchase details
          </Text>

          {/* Date Picker Button */}
          <TouchableOpacity
            style={[
              styles.inputBox,
              { backgroundColor: colors.card, borderColor: colors.border, marginBottom: 12 },
            ]}
            onPress={() => setShowDatePicker(true)}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons name="calendar" size={18} color={colors.primary} />
            <Text style={[styles.dateText, { color: colors.text }]}>{formatDate(date)}</Text>
            <MaterialCommunityIcons name="chevron-down" size={18} color={colors.textTertiary} />
          </TouchableOpacity>

          {showDatePicker && (
            <DateFieldPicker value={date} onChange={setDate} onClose={() => setShowDatePicker(false)} />
          )}

          {/* Supplier */}
          <View
            style={[
              styles.inputBox,
              { backgroundColor: colors.card, borderColor: colors.border, marginBottom: 12 },
            ]}
          >
            <MaterialCommunityIcons name="truck-delivery" size={18} color={colors.textSecondary} />
            <TextInput
              style={[styles.textInput, { color: colors.text }]}
              placeholder="Supplier name (optional)"
              placeholderTextColor={colors.textTertiary}
              value={supplier}
              onChangeText={setSupplier}
            />
          </View>

          {/* Notes */}
          <View
            style={[
              styles.inputBox,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <MaterialCommunityIcons name="note-text-outline" size={18} color={colors.textSecondary} />
            <TextInput
              style={[styles.textInput, { color: colors.text }]}
              placeholder={isPreform ? `Notes (e.g. Invoice #, Bulk ${preformBulkKg}kg)` : "Notes or remarks (optional)"}
              placeholderTextColor={colors.textTertiary}
              value={notes}
              onChangeText={setNotes}
            />
          </View>
        </View>

        {/* ── Submit Action Button ── */}
        <TouchableOpacity
          style={[styles.submitButton, { backgroundColor: colors.primary, opacity: saving ? 0.7 : 1 }]}
          onPress={handleSave}
          disabled={saving}
          activeOpacity={0.85}
        >
          <MaterialCommunityIcons name="clipboard-check-outline" size={20} color="#FFFFFF" />
          <Text style={styles.submitButtonText}>
            {saving ? 'Saving…' : 'Save purchase'}
          </Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
        </TransactionFormLayout>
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
  formGroup: {
    marginBottom: 20,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  varietyChipScroll: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  varietyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: 8,
    minWidth: 70,
    justifyContent: 'center',
  },
  varietyChipText: {
    fontSize: 14,
    fontWeight: '600',
  },
  singleVarietyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    gap: 12,
  },
  singleVarietyTextCol: {
    flex: 1,
  },
  singleVarietyTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  stepperContainer: {
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  stepperInner: {
    padding: 14,

  },
  stepperControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  stepBtn: {
    width: 46,
    height: 46,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperInputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 46,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
  },
  stepperInput: {
    minWidth: 0,
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  inputUnitTag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    borderWidth: 1,
    marginLeft: 6,
  },
  inputUnitText: {
    fontSize: 12,
    fontWeight: '700',
  },
  presetRow: {
    flexWrap: 'wrap',
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    justifyContent: 'space-between',
  },
  presetBtn: {
    flexGrow: 1, minWidth: 48, minHeight: 44,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetBtnText: {
    fontSize: 11,
    fontWeight: '600',
  },
  preformCountCard: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8,
    borderRadius: 12,
    borderWidth: 0,
    padding: 14,
    marginBottom: 20,
  },
  preformCountNumber: {
    fontSize: 23,
    fontFamily: 'Manrope_700Bold',
    letterSpacing: -0.5,
  },
  rateHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  basisToggle: {
    flexDirection: 'row',
    gap: 6,
  },
  basisBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  basisBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: 8,
    borderWidth: 1,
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
  },
  rateUnitSuffix: {
    fontSize: 13,
    fontWeight: '500',
  },
  rateSyncInfoText: {
    fontSize: 12,
  },
  dateText: {
    flex: 1,
    fontSize: 15,
  },
  calcCard: {
    padding: 16,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 20,
  },
  calcHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  calcLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  itemPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    borderWidth: 1,
  },
  itemPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  calcRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  calcTotal: {
    fontSize: 22,
    fontWeight: '800',
  },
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
    flexDirection: 'row',
    height: 52,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 4,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
