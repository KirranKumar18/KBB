import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Text,
  View
} from 'react-native';
import { useAppAlert } from '../components/AppAlert';
import DateFieldPicker from '../components/DateFieldPicker';
import { MobileChoice, MobileDateButton, MobileField, MobileForm, MobileSection } from '../components/mobile-form';
import { CASE_PRODUCTS, CaseProductConfig, getCaseProductConfig } from '../constants/cases';
import {
  recordCaseConversion,
  resolveMaterialsForCaseProduct,
} from '../database/queries/caseQueries';
import { usesSharedInventory } from '../services/sharedInventory';
import { useAppStore } from '../store/useAppStore';
import { useTheme } from '../theme/ThemeContext';
import { getToday } from '../utils/dateHelpers';
import { formatNumber } from '../utils/formatCurrency';

export default function AddCaseScreen({ navigation, route }: any) {
  const showAlert = useAppAlert();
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

  const handleSaveConversion = async () => {
    if (!/^\d+$/.test(casesInput.trim()) || !Number.isSafeInteger(numCases) || numCases <= 0 || !Number.isSafeInteger(totalBottles)) {
      showAlert('Validation Error', 'Please enter a valid number of cases (a whole number of at least 1).');
      return;
    }

    if (!materials.bottleType) {
      showAlert('Missing Item', `Finished bottle "${selectedProduct.bottleName}" not found in database.`);
      return;
    }

    if (!materials.preformType) {
      showAlert('Missing Raw Material', `Preform "${selectedProduct.preformDbName}" not found in raw materials inventory.`);
      return;
    }

    if (!materials.capType) {
      showAlert('Missing Raw Material', `Cap was not found in raw materials inventory.`);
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

      if (usesSharedInventory()) {
        showAlert('Not enough raw materials', warningParts.join('\n'));
        return;
      }
      showAlert(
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
      navigation.goBack();
      showAlert(
        'Conversion Saved',
        `Converted ${numCases} case${numCases === 1 ? '' : 's'} (${totalBottles} bottles of ${selectedProduct.volumeLabel}).\n\nDeducted ${requiredPreforms} preforms and ${requiredCaps} caps.`
      );
    } catch (err: any) {
      console.error('Case conversion error:', err);
      showAlert('Error', 'Failed to record case conversion: ' + (err?.message || String(err)));
    } finally {
      setSaving(false);
    }
  };

  return <MobileForm label="Convert to cases" onSave={handleSaveConversion} saving={saving} disabled={loadingMaterials} summary={`${formatNumber(totalBottles)} bottles · ${formatNumber(numCases)} cases`}>
    <MobileSection title="Choose bottle size" hint="Turn preforms and caps into finished cases.">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{CASE_PRODUCTS.map(product => <MobileChoice key={product.key} label={product.volumeLabel} selected={selectedProduct.key === product.key} disabled={saving} onPress={() => setSelectedProduct(product)} />)}</View>
      <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{bottlesPerCase} bottles in each case</Text>
      <MobileField label="Cases to produce" suffix="cases" value={casesInput} onChangeText={setCasesInput} keyboardType="number-pad" editable={!saving} maxLength={8} />
    </MobileSection>
    <MobileSection title="Materials needed">
      {loadingMaterials ? <ActivityIndicator color={colors.primary} /> : <>
        {[[selectedProduct.preformDbName, materials.preformType, requiredPreforms], ['Caps', materials.capType, requiredCaps]].map(([name, material, required]) => {
          const item = material as { currentStock: number } | null;
          const amount = required as number;
          const enough = !!item && item.currentStock >= amount;
          return <View key={name as string} style={{ gap: 5 }}><Text style={{ color: colors.text, fontWeight: '600' }}>{name as string}</Text><Text style={{ color: enough ? colors.textSecondary : colors.error, lineHeight: 21 }}>{formatNumber(amount)} needed · {item ? `${formatNumber(item.currentStock)} available` : 'Not found'}</Text></View>;
        })}
      </>}
    </MobileSection>
    <MobileSection title="Production details">
      <MobileDateButton label="Production date" value={date} onPress={() => setShowDatePicker(true)} />
      {showDatePicker && <DateFieldPicker value={date} onChange={setDate} onClose={() => setShowDatePicker(false)} />}
      <MobileField label="Notes (optional)" value={notes} onChangeText={setNotes} placeholder="Batch or other details" multiline editable={!saving} />
    </MobileSection>
  </MobileForm>;
}
