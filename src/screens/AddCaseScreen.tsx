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
  ActivityIndicator,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useSQLiteContext } from 'expo-sqlite';
import { useTheme } from '../theme/ThemeContext';
import { useAppStore } from '../store/useAppStore';
import { getToday, formatDate } from '../utils/dateHelpers';
import { formatNumber } from '../utils/formatCurrency';
import { AppHeader } from '../components';
import { CASE_PRODUCTS, CaseProductConfig, getCaseProductConfig } from '../constants/cases';
import {
  recordCaseConversion,
  resolveMaterialsForCaseProduct,
} from '../database/queries/caseQueries';

export default function AddCaseScreen({ navigation, route }: any) {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { triggerRefresh } = useAppStore();

  const initialProductKey = route?.params?.initialProductKey || '500ml';
  const [selectedProduct, setSelectedProduct] = useState<CaseProductConfig>(
    getCaseProductConfig(initialProductKey) || CASE_PRODUCTS[0]
  );

  const [casesInput, setCasesInput] = useState<string>('1');
  const [date, setDate] = useState<string>(getToday());
  const [showDatePicker, setShowDatePicker] = useState<boolean>(false);
  const [notes, setNotes] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);
  const [loadingMaterials, setLoadingMaterials] = useState<boolean>(true);

  // Resolved database items & current stocks
  const [materials, setMaterials] = useState<{
    bottleType: { id: number; name: string; currentStock: number } | null;
    preformType: { id: number; name: string; currentStock: number } | null;
    capType: { id: number; name: string; currentStock: number } | null;
    labelType: { id: number; name: string; currentStock: number } | null;
  }>({
    bottleType: null,
    preformType: null,
    capType: null,
    labelType: null,
  });

  const numCases = parseFloat(casesInput) || 0;
  const bottlesPerCase = selectedProduct.bottlesPerCase;
  const totalBottles = Math.round(numCases * bottlesPerCase);
  const requiredPreforms = totalBottles;
  const requiredCaps = totalBottles;

  // Load materials whenever product changes
  useEffect(() => {
    let isMounted = true;
    (async () => {
      setLoadingMaterials(true);
      try {
        const resolved = await resolveMaterialsForCaseProduct(db, selectedProduct.key);
        if (isMounted) {
          setMaterials(resolved);
        }
      } catch (err) {
        console.error('Error resolving materials for case:', err);
      } finally {
        if (isMounted) setLoadingMaterials(false);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, [db, selectedProduct]);

  const handleStepCases = (delta: number) => {
    const current = parseFloat(casesInput) || 0;
    const next = Math.max(1, current + delta);
    setCasesInput(next.toString());
  };

  const handleSaveConversion = async () => {
    if (numCases <= 0) {
      Alert.alert('Validation Error', 'Please enter a valid number of cases (at least 1).');
      return;
    }

    if (!materials.bottleType) {
      Alert.alert('Missing Item', `Finished bottle "${selectedProduct.bottleName}" not found in database.`);
      return;
    }

    if (!materials.preformType) {
      Alert.alert('Missing Raw Material', `Preform "${selectedProduct.preformDbName}" not found in raw materials inventory.`);
      return;
    }

    if (!materials.capType) {
      Alert.alert('Missing Raw Material', `Cap was not found in raw materials inventory.`);
      return;
    }

    // Check available stocks and warn if negative
    const preformDeficit = requiredPreforms > materials.preformType.currentStock;
    const capDeficit = requiredCaps > materials.capType.currentStock;

    if (preformDeficit || capDeficit) {
      const warningParts = [];
      if (preformDeficit) {
        warningParts.push(
          `• ${selectedProduct.preformDbName}: Need ${requiredPreforms}, have ${materials.preformType.currentStock}`
        );
      }
      if (capDeficit) {
        warningParts.push(
          `• Cap: Need ${requiredCaps}, have ${materials.capType.currentStock}`
        );
      }

      Alert.alert(
        'Insufficient Raw Materials',
        `Warning: You do not have enough raw materials in stock:\n\n${warningParts.join(
          '\n'
        )}\n\nDo you still want to proceed with this conversion?`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Proceed Anyway', style: 'destructive', onPress: executeSave },
        ]
      );
      return;
    }

    await executeSave();
  };

  const executeSave = async () => {
    if (!materials.bottleType || !materials.preformType || !materials.capType) return;

    setSaving(true);
    try {
      await recordCaseConversion(db, {
        bottleTypeId: materials.bottleType.id,
        bottleName: materials.bottleType.name,
        casesQuantity: numCases,
        bottlesPerCase: bottlesPerCase,
        totalBottles: totalBottles,
        preformTypeId: materials.preformType.id,
        preformName: materials.preformType.name,
        preformQuantity: requiredPreforms,
        capTypeId: materials.capType.id,
        capName: materials.capType.name,
        capQuantity: requiredCaps,
        labelTypeId: materials.labelType?.id,
        labelName: materials.labelType?.name,
        labelQuantity: 0,
        date: date,
        notes: notes.trim(),
      });

      triggerRefresh();
      Alert.alert(
        'Success',
        `Successfully converted ${numCases} case${numCases > 1 ? 's' : ''} (${totalBottles} bottles of ${selectedProduct.volumeLabel})!\n\nDeducted:\n• ${requiredPreforms} Preforms\n• ${requiredCaps} Caps`,
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );
    } catch (err: any) {
      console.error('Case conversion error:', err);
      Alert.alert('Error', 'Failed to record case conversion: ' + (err?.message || String(err)));
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <AppHeader
        title="CONVERT TO CASES"
        rightAction={
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.closeBtn}>
            <MaterialCommunityIcons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
        }
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Step 1: Select Bottle Size */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>1. SELECT BOTTLE SIZE</Text>
        <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
          Choose the standard bottle size to convert raw materials into cases.
        </Text>

        <View style={styles.productGrid}>
          {CASE_PRODUCTS.map((prod) => {
            const isSelected = prod.key === selectedProduct.key;
            return (
              <TouchableOpacity
                key={prod.key}
                activeOpacity={0.8}
                onPress={() => setSelectedProduct(prod)}
                style={[
                  styles.productCard,
                  {
                    backgroundColor: isSelected ? colors.surfaceElevated : colors.surface,
                    borderColor: isSelected ? colors.primary : colors.border,
                    borderWidth: isSelected ? 2 : 1,
                  },
                ]}
              >
                <View
                  style={[
                    styles.productIconCircle,
                    { backgroundColor: isSelected ? prod.badgeColor : colors.borderLight },
                  ]}
                >
                  <MaterialCommunityIcons
                    name={prod.icon as any}
                    size={22}
                    color={isSelected ? '#FFFFFF' : colors.textSecondary}
                  />
                </View>

                <Text style={[styles.productName, { color: colors.text }]}>{prod.volumeLabel}</Text>
                
                <View style={[styles.unitBadge, { backgroundColor: prod.lightColor }]}>
                  <Text style={[styles.unitBadgeText, { color: prod.badgeColor }]}>
                    {prod.bottlesPerCase} bottles / case
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Step 2: Enter Number of Cases */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardHeaderTitle, { color: colors.text }]}>2. NUMBER OF CASES</Text>
          <Text style={[styles.sectionSubtitle, { color: colors.textSecondary, marginBottom: 12 }]}>
            Standard unit: {bottlesPerCase} bottles per case
          </Text>

          <View style={styles.qtyRow}>
            <TouchableOpacity
              style={[styles.stepperBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
              onPress={() => handleStepCases(-1)}
            >
              <MaterialCommunityIcons name="minus" size={24} color={colors.text} />
            </TouchableOpacity>

            <TextInput
              style={[
                styles.qtyInput,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
              keyboardType="numeric"
              value={casesInput}
              onChangeText={(text) => setCasesInput(text.replace(/[^0-9.]/g, ''))}
              placeholder="0"
              placeholderTextColor={colors.textTertiary}
            />

            <TouchableOpacity
              style={[styles.stepperBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
              onPress={() => handleStepCases(1)}
            >
              <MaterialCommunityIcons name="plus" size={24} color={colors.text} />
            </TouchableOpacity>
          </View>

          {/* Quick preset increment buttons */}
          <View style={styles.chipsRow}>
            {[+5, +10, +25, +50, +100].map((step) => (
              <TouchableOpacity
                key={step}
                style={[styles.chip, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
                onPress={() => handleStepCases(step)}
              >
                <Text style={[styles.chipText, { color: colors.primary }]}>+{step}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Step 3: Conversion Summary & Real-time Material Calculation */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surfaceElevated, borderColor: colors.primary, borderWidth: 1.5 },
          ]}
        >
          <View style={styles.summaryHeader}>
            <MaterialCommunityIcons name="calculator-variant" size={22} color={colors.primary} />
            <Text style={[styles.summaryTitle, { color: colors.primary }]}>
              CONVERSION SUMMARY
            </Text>
          </View>

          <View style={styles.outputRow}>
            <View>
              <Text style={[styles.outputLabel, { color: colors.textSecondary }]}>
                Finished Product Output:
              </Text>
              <Text style={[styles.outputCases, { color: colors.text }]}>
                {formatNumber(numCases)} Cases{' '}
                <Text style={{ fontSize: 16, fontWeight: '500', color: colors.textSecondary }}>
                  ({formatNumber(totalBottles)} bottles)
                </Text>
              </Text>
            </View>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <Text style={[styles.subHeading, { color: colors.textSecondary }]}>
            RAW MATERIALS TO BE DEDUCTED:
          </Text>

          {loadingMaterials ? (
            <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 12 }} />
          ) : (
            <View style={styles.materialsList}>
              {/* Preforms */}
              <View style={[styles.materialRow, { borderColor: colors.border }]}>
                <View style={styles.matIconName}>
                  <MaterialCommunityIcons name="bottle-tonic-outline" size={20} color={colors.primary} />
                  <View style={{ marginLeft: 10 }}>
                    <Text style={[styles.matName, { color: colors.text }]}>
                      {materials.preformType?.name || selectedProduct.preformDbName}
                    </Text>
                    <Text style={[styles.matStock, { color: colors.textSecondary }]}>
                      Available stock: {formatNumber(materials.preformType?.currentStock ?? 0)} Nos
                    </Text>
                  </View>
                </View>
                <View style={styles.matDeductBadge}>
                  <Text style={styles.matDeductText}>-{formatNumber(requiredPreforms)}</Text>
                  {(materials.preformType?.currentStock ?? 0) >= requiredPreforms ? (
                    <MaterialCommunityIcons name="check-circle" size={16} color={colors.success} style={{ marginLeft: 4 }} />
                  ) : (
                    <MaterialCommunityIcons name="alert-circle" size={16} color={colors.error} style={{ marginLeft: 4 }} />
                  )}
                </View>
              </View>

              {/* Caps */}
              <View style={[styles.materialRow, { borderColor: colors.border }]}>
                <View style={styles.matIconName}>
                  <MaterialCommunityIcons name="circle-slice-8" size={20} color="#0D9488" />
                  <View style={{ marginLeft: 10 }}>
                    <Text style={[styles.matName, { color: colors.text }]}>Cap</Text>
                    <Text style={[styles.matStock, { color: colors.textSecondary }]}>
                      Available stock: {formatNumber(materials.capType?.currentStock ?? 0)} Nos
                    </Text>
                  </View>
                </View>
                <View style={styles.matDeductBadge}>
                  <Text style={styles.matDeductText}>-{formatNumber(requiredCaps)}</Text>
                  {(materials.capType?.currentStock ?? 0) >= requiredCaps ? (
                    <MaterialCommunityIcons name="check-circle" size={16} color={colors.success} style={{ marginLeft: 4 }} />
                  ) : (
                    <MaterialCommunityIcons name="alert-circle" size={16} color={colors.error} style={{ marginLeft: 4 }} />
                  )}
                </View>
              </View>
            </View>
          )}
        </View>

        {/* Step 4: Date & Notes */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardHeaderTitle, { color: colors.text }]}>3. DATE & NOTES</Text>

          {/* Date Picker */}
          <TouchableOpacity
            style={[styles.dateButton, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
            onPress={() => setShowDatePicker(true)}
          >
            <MaterialCommunityIcons name="calendar" size={20} color={colors.primary} />
            <Text style={[styles.dateText, { color: colors.text }]}>
              Date: {formatDate(date)}
            </Text>
            <MaterialCommunityIcons name="chevron-down" size={20} color={colors.textTertiary} />
          </TouchableOpacity>

          {showDatePicker && (
            <DateTimePicker
              value={new Date(date + 'T00:00:00')}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={(_, selectedDate) => {
                setShowDatePicker(false);
                if (selectedDate) {
                  setDate(selectedDate.toISOString().split('T')[0]);
                }
              }}
            />
          )}

          {/* Notes */}
          <TextInput
            style={[
              styles.notesInput,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
            placeholder="Add optional notes (e.g. Shift 1 production, Batch #12)..."
            placeholderTextColor={colors.textTertiary}
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={2}
          />
        </View>

        {/* Submit Button */}
        <TouchableOpacity
          style={[
            styles.submitButton,
            { backgroundColor: colors.primary, opacity: saving ? 0.7 : 1 },
          ]}
          onPress={handleSaveConversion}
          disabled={saving}
          activeOpacity={0.8}
        >
          {saving ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <MaterialCommunityIcons name="archive-arrow-down" size={22} color="#FFFFFF" />
              <Text style={styles.submitButtonText}>
                CONVERT {formatNumber(numCases)} CASES ({formatNumber(totalBottles)} BOTTLES)
              </Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  closeBtn: {
    padding: 6,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 13,
    marginBottom: 14,
  },
  productGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
    marginBottom: 20,
  },
  productCard: {
    width: '48%',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  productIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  productName: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 6,
  },
  unitBadge: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  unitBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  card: {
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    marginBottom: 16,
  },
  cardHeaderTitle: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 10,
  },
  stepperBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyInput: {
    flex: 1,
    marginHorizontal: 12,
    height: 48,
    borderRadius: 10,
    borderWidth: 1,
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
  },
  chipsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginTop: 6,
  },
  chip: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  summaryTitle: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginLeft: 8,
  },
  outputRow: {
    marginBottom: 10,
  },
  outputLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 2,
  },
  outputCases: {
    fontSize: 22,
    fontWeight: '800',
  },
  divider: {
    height: 1,
    marginVertical: 12,
  },
  subHeading: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  materialsList: {
    gap: 10,
  },
  materialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  matIconName: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  matName: {
    fontSize: 14,
    fontWeight: '700',
  },
  matStock: {
    fontSize: 11,
    marginTop: 1,
  },
  matDeductBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  matDeductText: {
    color: '#DC2626',
    fontWeight: '800',
    fontSize: 13,
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 14,
    marginBottom: 12,
  },
  dateText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 10,
  },
  notesInput: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
    fontSize: 14,
    minHeight: 60,
    textAlignVertical: 'top',
  },
  submitButton: {
    height: 52,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginLeft: 8,
  },
});
