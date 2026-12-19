import CapProducerChoice from '../components/CapProducerChoice';
import { CAP_SUPPLIERS } from '../constants/capSuppliers';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import {
  Text,
  View
} from 'react-native';
import { ItemSelectModal } from '../components';
import { useAppAlert } from '../components/AppAlert';
import DateFieldPicker from '../components/DateFieldPicker';
import { MobileBill, OptionalDetails, MobileChoice, MobileDateButton, MobileField, MobileForm, MobileSection } from '../components/mobile-form';
import {
  RAW_MATERIALS,
  RawMaterialDefinition,
  calculatePreformCount,
  formatVariantDbName,
  getVarietyWeightInGrams,
} from '../constants/rawMaterials';
import { ensureRawMaterialsSeeded } from '../database/migrations';
import { addPreformType, getAllPreformTypes } from '../database/queries/preformTypeQueries';
import { addBatchPurchases } from '../database/queries/purchaseQueries';
import { usesSharedInventory } from '../services/sharedInventory';
import { useAppStore } from '../store/useAppStore';
import { useTheme } from '../theme/ThemeContext';
import { PreformType } from '../types';
import { getToday } from '../utils/dateHelpers';
import { purchaseSelection } from '../utils/materials';

export default function AddPurchaseScreen({ navigation, route }: any) {
  const showAlert = useAppAlert();
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { triggerRefresh } = useAppStore();

  const [preformTypes, setPreformTypes] = useState<PreformType[]>([]);
  const [selectedMaterial, setSelectedMaterial] = useState<RawMaterialDefinition>(RAW_MATERIALS[0]);
  const [selectedVariety, setSelectedVariety] = useState<string>(RAW_MATERIALS[0].varieties[0]);

  // General material quantity & rate
  const [quantity, setQuantity] = useState<string>('');
  const [rate, setRate] = useState<string>('');
  const [rateBasis, setRateBasis] = useState<'unit' | 'hundred'>('unit');

  // Dedicated Preform Bulk Purchase state:
  // Preforms are purchased in bulk by weight (e.g. 1000 kg at ₹178/kg).
  // Rate is per kg. Per-piece rate is derived for inventory storage.
  const [preformBulkKg, setPreformBulkKg] = useState<string>('');
  const [preformRatePerKg, setPreformRatePerKg] = useState<string>('');
  const [preformTotalAmount, setPreformTotalAmount] = useState<string>('');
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

  const [capProducer, setCapProducer] = useState(0);
  const isCap = selectedMaterial.id === 'cap';
  const capSupplier = CAP_SUPPLIERS[capProducer];
  const displayUnit = isCap ? 'boxes' : selectedMaterial.unit;
  const priceUnit = isCap ? 'box' : selectedMaterial.unit;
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
  const effectiveUnitRate = isCap ? numRate : rateBasis === 'hundred' ? numRate / 100 : numRate;
  const generalTotalAmount = numQty * effectiveUnitRate;

  // Effective values for current transaction
  const effectiveQuantity = isPreform ? preformCount : isCap ? numQty * capSupplier.piecesPerBox : numQty;
  const effectiveRate = isPreform ? preformPerPieceRate : isCap ? numRate / capSupplier.piecesPerBox : effectiveUnitRate;
  const totalAmount = isPreform ? preformTotal : generalTotalAmount;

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
      setPreformBulkKg('');
      setPreformRatePerKg('');
      setPreformTotalAmount('');
      setPreformRateInputMode('rate');
    } else if (material.id === 'cap') {
      setQuantity(''); setRate(''); setRateBasis('unit');
    } else if (material.unit === 'Nos') {
      setQuantity('');
      setRateBasis('hundred');
      setRate('');
    } else if (material.unit === 'Ltr') {
      setQuantity('');
      setRateBasis('unit');
      setRate('');
    } else {
      // Kg
      setQuantity('');
      setRateBasis('unit');
      setRate('');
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

  const handleSave = async () => {
    if (isCap && (!Number.isSafeInteger(numQty) || !Number.isSafeInteger(numQty * capSupplier.piecesPerBox) || numQty <= 0)) { showAlert('Invalid boxes', 'Enter a positive whole number of cap boxes.'); return; }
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
        isCap ? capSupplier.name : supplier.trim(),
        date,
        isCap ? [saveNotes, `Cap boxes: ${numQty} @ ${capSupplier.piecesPerBox} pieces/box`].filter(Boolean).join('\n') : saveNotes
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

  return <MobileForm label="Save purchase" onSave={handleSave} saving={saving} total={totalAmount}>
    <MobileSection title="What did you buy?">
      <ItemSelectModal selectedMaterial={selectedMaterial} onSelectMaterial={handleSelectMaterial} label="Material" />
      {selectedMaterial.hasMultipleVarieties && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{selectedMaterial.varieties.map(variety => <MobileChoice key={variety} label={variety} selected={selectedVariety === variety} onPress={() => setSelectedVariety(variety)} disabled={saving} />)}</View>}
    </MobileSection>
    {isCap && <CapProducerChoice selected={capProducer} onSelect={setCapProducer} />}
    <MobileSection title={isPreform ? 'Weight and price' : 'Quantity and price'} hint={isPreform ? 'Enter the weight bought. Pieces are calculated for you.' : undefined}>
      {isPreform ? <>
        <MobileField label="Weight" suffix="kg" value={preformBulkKg} onChangeText={setPreformBulkKg} placeholder="0" keyboardType="decimal-pad" editable={!saving} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><MobileChoice label="Price per kg" selected={preformRateInputMode === 'rate'} onPress={() => changePreformPricingMode('rate')} /><MobileChoice label="Bill total" selected={preformRateInputMode === 'total'} onPress={() => changePreformPricingMode('total')} /></View>
        <MobileField label={preformRateInputMode === 'rate' ? 'Price per kg (₹)' : 'Bill total (₹)'} value={preformRateInputMode === 'rate' ? preformRatePerKg : preformTotalAmount} onChangeText={preformRateInputMode === 'rate' ? setPreformRatePerKg : setPreformTotalAmount} placeholder="0.00" keyboardType="decimal-pad" editable={!saving} />
        <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{preformCount.toLocaleString('en-IN')} preforms − {Math.ceil(preformCount / 100).toLocaleString('en-IN')} wastage (1%) = {Math.floor(preformCount * 99 / 100).toLocaleString('en-IN')} finished bottles</Text>
      </> : <>
        <MobileField label="Quantity" suffix={displayUnit} value={quantity} onChangeText={setQuantity} placeholder="0" keyboardType="decimal-pad" editable={!saving} />
        {!isCap && selectedMaterial.unit === 'Nos' && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><MobileChoice label="Per 100" selected={rateBasis === 'hundred'} onPress={() => setRateBasis('hundred')} /><MobileChoice label="Per piece" selected={rateBasis === 'unit'} onPress={() => setRateBasis('unit')} /></View>}
        <MobileField label={`Price per ${!isCap && rateBasis === 'hundred' ? '100 ' : ''}${priceUnit} (₹)`} value={rate} onChangeText={setRate} placeholder="0.00" keyboardType="decimal-pad" editable={!saving} />
      </>}
    {isCap && <Text style={{ color: colors.textSecondary }}>{numQty.toLocaleString('en-IN')} boxes × {capSupplier.piecesPerBox.toLocaleString('en-IN')} = {effectiveQuantity.toLocaleString('en-IN')} cap pieces</Text>}
    </MobileSection>
    <MobileSection title="Purchase details">
      <MobileDateButton label="Purchase date" value={date} onPress={() => setShowDatePicker(true)} />
      {showDatePicker && <DateFieldPicker value={date} onChange={setDate} onClose={() => setShowDatePicker(false)} />}
      <OptionalDetails title={isCap ? 'Purchase notes' : 'Supplier and notes'}>
      {!isCap && <MobileField label="Supplier (optional)" value={isCap ? capSupplier.name : supplier} onChangeText={setSupplier} placeholder="Supplier name" autoCapitalize="words" editable={!saving} />}
      <MobileField label="Notes (optional)" value={notes} onChangeText={setNotes} placeholder="Invoice number or other details" editable={!saving} multiline />
      </OptionalDetails>
    </MobileSection>
    <MobileBill bill={{ kind: 'purchase', date, party: isCap ? capSupplier.name : supplier, notes, total: totalAmount,
      lines: [{ name: formatVariantDbName(selectedMaterial, selectedVariety), quantity: isPreform ? numPreformBulkKg : numQty, unit: isPreform ? 'kg' : displayUnit, rate: isPreform ? numPreformRatePerKg : effectiveUnitRate, amount: totalAmount, detail: isPreform ? `${preformCount.toLocaleString('en-IN')} pieces · ${selectedVariety} each` : undefined }] }} />
  </MobileForm>;
}
