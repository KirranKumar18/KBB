import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Platform,
  Alert,
  KeyboardAvoidingView,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useSQLiteContext } from 'expo-sqlite';
import { useTheme } from '../../theme/ThemeContext';
import { useAppStore } from '../../store/useAppStore';
import { getAllPreformTypes } from '../../database/queries/preformTypeQueries';
import { addBatchPurchases } from '../../database/queries/purchaseQueries';
import { ensureRawMaterialsSeeded } from '../../database/migrations';
import { PreformType } from '../../types';
import { getToday, formatDate } from '../../utils/dateHelpers';
import { formatCurrency } from '../../utils/formatCurrency';
import { AppHeader, ItemSelectModal } from '../../components';
import {
  RAW_MATERIALS,
  RawMaterialDefinition,
  formatVariantDbName,
  getVarietyWeightInGrams,
  calculatePreformCount,
} from '../../constants/rawMaterials';

export default function AddPurchaseScreen({ navigation }: any) {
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
  // Preforms are purchased in bulk (e.g. 1000 kg). Dividing bulk weight by variety weight (e.g. 10g) yields count (100,000 pcs).
  // The final rate is the unit rate per piece (₹/pc).
  const [preformBulkKg, setPreformBulkKg] = useState<string>('1000');
  const [preformFinalRate, setPreformFinalRate] = useState<string>('1.25');
  const [preformTotalAmount, setPreformTotalAmount] = useState<string>('125000');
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
        await ensureRawMaterialsSeeded(db);
        const types = await getAllPreformTypes(db);
        setPreformTypes(types);
      } catch (err) {
        console.error('Error loading inventory types:', err);
      }
    })();
  }, [db]);

  const isPreform = selectedMaterial.id === 'preform';
  const preformVarietyWeight = isPreform ? getVarietyWeightInGrams(selectedVariety) : 0;
  const numPreformBulkKg = parseFloat(preformBulkKg) || 0;
  const preformCount = isPreform ? calculatePreformCount(numPreformBulkKg, preformVarietyWeight) : 0;
  const numPreformFinalRate = parseFloat(preformFinalRate) || 0;
  const preformTotal = preformCount * numPreformFinalRate;

  // General raw materials calculations
  const numQty = parseFloat(quantity) || 0;
  const numRate = parseFloat(rate) || 0;
  const effectiveUnitRate = rateBasis === 'hundred' ? numRate / 100 : numRate;
  const generalTotalAmount = numQty * effectiveUnitRate;

  // Effective values for current transaction
  const effectiveQuantity = isPreform ? preformCount : numQty;
  const effectiveRate = isPreform ? numPreformFinalRate : effectiveUnitRate;
  const totalAmount = isPreform ? preformTotal : generalTotalAmount;

  // Step preform bulk weight in kg
  const handleStepPreformKg = (delta: number) => {
    const current = parseFloat(preformBulkKg) || 0;
    const next = Math.max(0, current + delta);
    setPreformBulkKg(next.toString());
    const newCount = calculatePreformCount(next, preformVarietyWeight);
    if (preformRateInputMode === 'total') {
      const currentTotal = parseFloat(preformTotalAmount) || 0;
      if (newCount > 0 && currentTotal > 0) {
        setPreformFinalRate((currentTotal / newCount).toFixed(4));
      }
    } else {
      const currentRate = parseFloat(preformFinalRate) || 0;
      if (newCount > 0 && currentRate > 0) {
        setPreformTotalAmount((newCount * currentRate).toFixed(2));
      }
    }
  };

  const handlePreformBulkKgChange = (text: string) => {
    setPreformBulkKg(text);
    const kg = parseFloat(text) || 0;
    const newCount = calculatePreformCount(kg, preformVarietyWeight);
    if (preformRateInputMode === 'total') {
      const currentTotal = parseFloat(preformTotalAmount) || 0;
      if (newCount > 0 && currentTotal > 0) {
        setPreformFinalRate((currentTotal / newCount).toFixed(4));
      }
    } else {
      const currentRate = parseFloat(preformFinalRate) || 0;
      if (newCount > 0 && currentRate > 0) {
        setPreformTotalAmount((newCount * currentRate).toFixed(2));
      }
    }
  };

  const handlePreformRateChange = (val: string) => {
    setPreformFinalRate(val);
    const r = parseFloat(val) || 0;
    if (preformCount > 0 && r > 0) {
      setPreformTotalAmount((preformCount * r).toFixed(2));
    } else {
      setPreformTotalAmount('');
    }
  };

  const handlePreformTotalChange = (val: string) => {
    setPreformTotalAmount(val);
    const t = parseFloat(val) || 0;
    if (preformCount > 0 && t > 0) {
      setPreformFinalRate((t / preformCount).toFixed(4));
    } else {
      setPreformFinalRate('');
    }
  };

  // Variety selection
  const handleSelectVariety = (variety: string) => {
    setSelectedVariety(variety);
    if (isPreform) {
      const vGrams = getVarietyWeightInGrams(variety);
      const newCount = calculatePreformCount(numPreformBulkKg, vGrams);
      if (preformRateInputMode === 'total') {
        const currentTotal = parseFloat(preformTotalAmount) || 0;
        if (newCount > 0 && currentTotal > 0) {
          setPreformFinalRate((currentTotal / newCount).toFixed(4));
        }
      } else {
        const currentRate = parseFloat(preformFinalRate) || 0;
        if (newCount > 0 && currentRate > 0) {
          setPreformTotalAmount((newCount * currentRate).toFixed(2));
        }
      }
    }
  };

  // When material changes, update variety and default step size
  const handleSelectMaterial = (material: RawMaterialDefinition) => {
    setSelectedMaterial(material);
    setSelectedVariety(material.varieties[0]);
    if (material.id === 'preform') {
      setPreformBulkKg('1000');
      setPreformFinalRate('1.25');
      const vGrams = getVarietyWeightInGrams(material.varieties[0]);
      const cnt = calculatePreformCount(1000, vGrams);
      setPreformTotalAmount((cnt * 1.25).toFixed(2));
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

  const handleStepQty = (delta: number) => {
    const current = parseFloat(quantity) || 0;
    const next = Math.max(0, current + delta);
    setQuantity(next.toString());
  };

  const handleSave = async () => {
    if (isPreform) {
      if (numPreformBulkKg <= 0) {
        Alert.alert('Validation Error', 'Please enter a valid bulk preform weight in Kg (e.g. 1000 kg).');
        return;
      }
      if (preformCount <= 0) {
        Alert.alert('Validation Error', 'Calculated piece count must be greater than 0.');
        return;
      }
      if (numPreformFinalRate <= 0) {
        Alert.alert('Validation Error', 'Please enter a valid final rate per piece.');
        return;
      }
    } else {
      if (numQty <= 0) {
        Alert.alert('Validation Error', `Please enter a valid quantity in ${selectedMaterial.unit}.`);
        return;
      }
      if (numRate <= 0) {
        Alert.alert('Validation Error', 'Please enter a valid purchase rate.');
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
          const insertResult = await db.runAsync(
            `INSERT INTO preform_types (name, unit_label, sort_order, low_stock_threshold, active)
             VALUES (?, ?, 99, 500, 1)`,
            [targetDbName, targetUnit]
          );
          typeId = insertResult.lastInsertRowId;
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
      Alert.alert('Error', 'Failed to save purchase entry.');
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
        title="RAW MATERIAL STOCK"
        rightAction={
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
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
          <Text style={[styles.pageTitle, { color: colors.text }]}>Add Purchase</Text>
          <Text style={[styles.pageSubtitle, { color: colors.textSecondary }]}>
            Record incoming raw material stock to ledger
          </Text>
        </View>

        {/* 1. Item <select> Dropdown */}
        <ItemSelectModal
          selectedMaterial={selectedMaterial}
          onSelectMaterial={handleSelectMaterial}
          label="1. Raw Material Item"
        />

        {/* 2. Variety Selection */}
        <View style={styles.formGroup}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.fieldLabel, { color: colors.text }]}>
              2. Variety / Specification
            </Text>
            <Text style={[styles.fieldHelper, { color: colors.textTertiary }]}>
              {selectedMaterial.hasMultipleVarieties ? 'Select specification' : 'Single variety'}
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
                    onPress={() => handleSelectVariety(variety)}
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
                <Text style={[styles.singleVarietySub, { color: colors.textSecondary }]}>
                  {selectedMaterial.name} has only one standard specification
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* ── Preform Bulk Weight & Calculated Piece Count Section ── */}
        {isPreform ? (
          <>
            {/* 3. Bulk Purchase Weight (Kg) */}
            <View style={styles.formGroup}>
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.fieldLabel, { color: colors.text }]}>
                  3. Bulk Purchase Weight (Kg)
                </Text>
                <View style={[styles.infoPill, { backgroundColor: colors.surfaceElevated, borderColor: colors.borderLight }]}>
                  <MaterialCommunityIcons name="scale" size={13} color={colors.primary} />
                  <Text style={[styles.infoPillText, { color: colors.primary }]}>
                    Variety: {selectedVariety}
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.stepperContainer,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <View style={[styles.stepperStripe, { backgroundColor: colors.primary }]} />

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
                        onChangeText={handlePreformBulkKgChange}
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
              <View style={styles.preformCountHeader}>
                <View style={styles.preformCountTitleRow}>
                  <MaterialCommunityIcons name="calculator-variant-outline" size={18} color={colors.primary} />
                  <Text style={[styles.preformCountTitle, { color: colors.primary }]}>
                    CALCULATED PIECE COUNT
                  </Text>
                </View>
                <View style={[styles.preformFormulaTag, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
                  <Text style={[styles.preformFormulaText, { color: colors.textSecondary }]}>
                    ({numPreformBulkKg.toLocaleString()} kg × 1,000) ÷ {preformVarietyWeight}g
                  </Text>
                </View>
              </View>

              <View style={styles.preformCountBody}>
                <Text style={[styles.preformCountNumber, { color: colors.text }]}>
                  {preformCount.toLocaleString()}
                </Text>
                <Text style={[styles.preformCountUnitLabel, { color: colors.primary }]}>
                  Pieces (Nos)
                </Text>
              </View>

              <Text style={[styles.preformCountExplanation, { color: colors.textSecondary }]}>
                Bulk {numPreformBulkKg.toLocaleString()} kg divided by {preformVarietyWeight}g variety weight = <Text style={{ fontWeight: '700', color: colors.text }}>{preformCount.toLocaleString()} preform pieces</Text> to credit to inventory.
              </Text>
            </View>

            {/* 5. Final Rate (₹ per piece) */}
            <View style={styles.formGroup}>
              <View style={styles.rateHeaderRow}>
                <View>
                  <Text style={[styles.fieldLabel, { color: colors.text }]}>
                    4. Final Rate
                  </Text>
                  <Text style={[styles.fieldSubLabel, { color: colors.textTertiary }]}>
                    Cost per piece (Rate per kg is not required)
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
                    onPress={() => setPreformRateInputMode('rate')}
                  >
                    <Text
                      style={[
                        styles.basisBtnText,
                        { color: preformRateInputMode === 'rate' ? '#FFFFFF' : colors.textSecondary },
                      ]}
                    >
                      Rate / Piece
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
                    onPress={() => setPreformRateInputMode('total')}
                  >
                    <Text
                      style={[
                        styles.basisBtnText,
                        { color: preformRateInputMode === 'total' ? '#FFFFFF' : colors.textSecondary },
                      ]}
                    >
                      Total Bill (₹)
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
                    value={preformFinalRate}
                    onChangeText={handlePreformRateChange}
                    placeholder="1.25"
                    placeholderTextColor={colors.textTertiary}
                  />
                  <Text style={[styles.rateUnitSuffix, { color: colors.textTertiary }]}>
                    / piece
                  </Text>
                </View>
              ) : (
                <View style={[styles.inputBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Text style={[styles.currencyPrefix, { color: colors.textSecondary }]}>₹</Text>
                  <TextInput
                    style={[styles.textInput, { color: colors.text }]}
                    keyboardType="decimal-pad"
                    value={preformTotalAmount}
                    onChangeText={handlePreformTotalChange}
                    placeholder="125000"
                    placeholderTextColor={colors.textTertiary}
                  />
                  <Text style={[styles.rateUnitSuffix, { color: colors.textTertiary }]}>
                    Total Bill
                  </Text>
                </View>
              )}

              {/* Sub-info showing sync between rate and total */}
              <View style={styles.rateSyncInfoRow}>
                {preformRateInputMode === 'rate' ? (
                  <Text style={[styles.rateSyncInfoText, { color: colors.textSecondary }]}>
                    Total Bill: <Text style={{ fontWeight: '700', color: colors.primary }}>{formatCurrency(preformTotal)}</Text>
                  </Text>
                ) : (
                  <Text style={[styles.rateSyncInfoText, { color: colors.textSecondary }]}>
                    Final Rate: <Text style={{ fontWeight: '700', color: colors.primary }}>₹{numPreformFinalRate.toFixed(4)}</Text> / piece
                  </Text>
                )}

                {preformVarietyWeight > 0 && numPreformFinalRate > 0 && (
                  <Text style={[styles.rateEquivalentText, { color: colors.textTertiary }]}>
                    (₹{(numPreformFinalRate * (1000 / preformVarietyWeight)).toFixed(2)}/kg equiv)
                  </Text>
                )}
              </View>
            </View>
          </>
        ) : (
          /* ── Standard Raw Material Inputs (Caps, Labels, Shrink Roll, Gum, Ink, Solvent) ── */
          <>
            {/* 3. Quantity in Standard Units */}
            <View style={styles.formGroup}>
              <Text style={[styles.fieldLabel, { color: colors.text }]}>
                3. Quantity ({selectedMaterial.unit})
              </Text>

              <View
                style={[
                  styles.stepperContainer,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <View style={[styles.stepperStripe, { backgroundColor: colors.primary }]} />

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
                  4. Rate (₹ per {rateBasis === 'hundred' ? `100 ${selectedMaterial.unit}` : selectedMaterial.unit})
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

        {/* ── Calculation Breakdown Card ── */}
        <View
          style={[
            styles.calcCard,
            { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
          ]}
        >
          <View style={styles.calcHeaderRow}>
            <Text style={[styles.calcLabel, { color: colors.textSecondary }]}>
              ESTIMATED TOTAL EXPENSE
            </Text>
            <View style={[styles.itemPill, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.itemPillText, { color: colors.primary }]}>
                {formatVariantDbName(selectedMaterial, selectedVariety)}
              </Text>
            </View>
          </View>

          <View style={styles.calcRow}>
            <Text style={[styles.calcFormula, { color: colors.textSecondary }]}>
              {isPreform
                ? `${preformCount.toLocaleString()} pcs × ₹${numPreformFinalRate.toFixed(2)} =`
                : rateBasis === 'hundred'
                ? `${quantity || 0} / 100 × ₹${numRate.toFixed(2)} =`
                : `${quantity || 0} ${selectedMaterial.unit} × ₹${numRate.toFixed(2)} =`}
            </Text>
            <Text style={[styles.calcTotal, { color: colors.primary }]}>
              {formatCurrency(totalAmount)}
            </Text>
          </View>

          {isPreform && preformCount > 0 && (
            <View style={[styles.stockCreditPill, { backgroundColor: colors.primaryLight + '15', borderColor: colors.primaryLight + '35' }]}>
              <MaterialCommunityIcons name="check-circle-outline" size={15} color={colors.primary} />
              <Text style={[styles.stockCreditText, { color: colors.primary }]}>
                +{preformCount.toLocaleString()} Nos will be added to {formatVariantDbName(selectedMaterial, selectedVariety)} stock
              </Text>
            </View>
          )}
        </View>

        {/* ── Transaction Details (Date, Supplier, Notes) ── */}
        <View style={styles.detailsSection}>
          <Text style={[styles.detailsTitle, { color: colors.textSecondary }]}>
            TRANSACTION DETAILS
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
            {saving ? 'RECORDING PURCHASE...' : 'ADD PURCHASE'}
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
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  fieldSubLabel: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  fieldHelper: {
    fontSize: 12,
    fontWeight: '500',
  },
  infoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  infoPillText: {
    fontSize: 11,
    fontWeight: '600',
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
  singleVarietySub: {
    fontSize: 12,
    marginTop: 1,
  },
  stepperContainer: {
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  stepperStripe: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  stepperInner: {
    padding: 14,
    paddingLeft: 18,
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
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    justifyContent: 'space-between',
  },
  presetBtn: {
    flex: 1,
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
    borderRadius: 12,
    borderWidth: 1.5,
    padding: 16,
    marginBottom: 20,
  },
  preformCountHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  preformCountTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  preformCountTitle: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  preformFormulaTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  preformFormulaText: {
    fontSize: 11,
    fontWeight: '600',
  },
  preformCountBody: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginVertical: 4,
  },
  preformCountNumber: {
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  preformCountUnitLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
  preformCountExplanation: {
    fontSize: 12,
    marginTop: 6,
    lineHeight: 18,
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
  rateSyncInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingHorizontal: 4,
  },
  rateSyncInfoText: {
    fontSize: 12,
  },
  rateEquivalentText: {
    fontSize: 11,
    fontStyle: 'italic',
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
    textTransform: 'uppercase',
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
  calcFormula: {
    fontSize: 13,
  },
  calcTotal: {
    fontSize: 22,
    fontWeight: '800',
  },
  stockCreditPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    marginTop: 10,
  },
  stockCreditText: {
    fontSize: 12,
    fontWeight: '600',
  },
  detailsSection: {
    marginBottom: 24,
  },
  detailsTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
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
