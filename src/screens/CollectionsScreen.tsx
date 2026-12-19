import { useFocusEffect } from '@react-navigation/native';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import DateFieldPicker from '../components/DateFieldPicker';
import { useAppAlert } from '../components/AppAlert';
import { addReceivable, listReceivables, recordReceipt, type ReceivableInvoice } from '../database/queries/receivableQueries';
import { useTheme } from '../theme/ThemeContext';
import { layout } from '../theme/layout';
import { formatDate, getToday } from '../utils/dateHelpers';
import { formatCurrency } from '../utils/formatCurrency';

function amountInPaise(input: string) {
  const match = /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(input.trim());
  return match ? Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0')) : 0;
}

function newInvoice() {
  const today = getToday();
  return { reference: '', customer: '', amount: '', issuedOn: today, dueOn: today };
}

export default function CollectionsScreen({ route, navigation }: any) {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const showAlert = useAppAlert();
  const [invoices, setInvoices] = useState<ReceivableInvoice[] | null>();
  const mode: 'new' | number | null = route.name === 'NewInvoice' ? 'new' : route.params?.invoiceId ?? null;
  const [draft, setDraft] = useState(newInvoice);
  const [picker, setPicker] = useState<'issuedOn' | 'dueOn' | null>(null);
  const [receipt, setReceipt] = useState('');
  const [saving, setSaving] = useState(false);
  const today = getToday();

  useFocusEffect(React.useCallback(() => {
    let active = true;
    listReceivables(db).then(
      rows => { if (active) setInvoices(rows); },
      error => { if (active) { console.error('Could not load receivables', error); setInvoices(null); } },
    );
    return () => { active = false; };
  }, [db]));

  async function save() {
    if (saving || mode === null) return;
    const amountPaise = amountInPaise(mode === 'new' ? draft.amount : receipt);
    if (!amountPaise) {
      showAlert('Invalid amount', 'Enter a positive amount in rupees with up to two decimal places.');
      return;
    }
    if (mode === 'new' && (!draft.reference.trim() || !draft.customer.trim()
      || draft.dueOn < draft.issuedOn || draft.issuedOn > today)) {
      showAlert('Check invoice details', 'Enter the invoice number and customer. Use an issue date on or before today and a due date on or after the issue date.');
      return;
    }
    setSaving(true);
    try {
      const result = mode === 'new'
        ? await addReceivable(db, {
            reference: draft.reference.trim(),
            customer: draft.customer.trim(),
            issuedOn: draft.issuedOn,
            dueOn: draft.dueOn,
            amountPaise,
          })
        : await recordReceipt(db, mode, amountPaise, today);
      if (result.changes !== 1) {
        showAlert(mode === 'new' ? 'Invoice already tracked' : 'Check receipt amount', mode === 'new'
          ? 'An invoice with this number and issue date already exists.'
          : 'The receipt must be within the current outstanding balance.');
        setInvoices(await listReceivables(db));
        return;
      }
      navigation.goBack();
    } catch (error) {
      console.error('Could not save receivable', error);
      showAlert('Save failed', 'The entry could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  const outstanding = invoices?.reduce((sum, row) => sum + row.outstandingPaise, 0) ?? 0;
  const overdue = invoices?.reduce((sum, row) => sum + (row.dueOn < today ? row.outstandingPaise : 0), 0) ?? 0;
  const money = (paise: number) => formatCurrency(paise / 100);
  const card = [styles.card, { backgroundColor: colors.card, borderColor: colors.border }];
  const label = [styles.label, { color: colors.text }];
  const detail = { color: colors.textSecondary, lineHeight: 20 };
  const inputStyle = [styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.surface }];

  const action = (title: string, onPress: () => void, secondary = false) => (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: saving }} disabled={saving} onPress={onPress}
      android_ripple={{ color: secondary ? colors.borderLight : 'rgba(255,255,255,0.18)' }}
      style={[styles.button, { backgroundColor: secondary ? colors.surface : colors.primary, opacity: saving ? 0.5 : 1 }]}>
      <Text style={[styles.label, { color: secondary ? colors.text : '#FFF', textAlign: 'center' }]}>{title}</Text>
    </Pressable>
  );

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {mode === null && <View style={[card, { backgroundColor: colors.accentLight, borderColor: colors.accentLight }]}>
        {invoices && <View style={styles.metrics}>
          <View style={styles.metric}><Text style={detail}>Outstanding</Text><Text style={[styles.metricAmount, { color: colors.text }]}>{money(outstanding)}</Text></View>
          <View style={styles.metric}><Text style={detail}>Overdue</Text><Text style={[styles.metricAmount, { color: overdue > 0 ? colors.error : colors.text }]}>{money(overdue)}</Text></View>
        </View>}

        <Text style={detail}>Collections are saved on this device.</Text>
        {invoices && action('Track an invoice', () => navigation.navigate('NewInvoice'))}
      </View>}

      {mode === 'new' && <View style={card}>
        <Text accessibilityRole="header" style={label}>Track an issued invoice</Text>
        {([['reference', 'Invoice number'], ['customer', 'Customer'], ['amount', 'Invoice total (₹)']] as const).map(([key, name]) => (
          <View key={key} style={styles.field}>
            <Text style={label}>{name}</Text>
            <TextInput accessibilityLabel={name} style={inputStyle} value={draft[key]} keyboardType={key === 'amount' ? 'decimal-pad' : 'default'}
              onChangeText={value => setDraft(prev => ({ ...prev, [key]: value }))} maxLength={key === 'amount' ? 13 : 150} />
          </View>
        ))}
        <View style={styles.row}>
          {action(`Issued ${formatDate(draft.issuedOn)}`, () => setPicker('issuedOn'), true)}
          {action(`Due ${formatDate(draft.dueOn)}`, () => setPicker('dueOn'), true)}
        </View>
        {picker && <DateFieldPicker key={picker} value={draft[picker]} onChange={value => setDraft(prev => ({ ...prev, [picker]: value }))} onClose={() => setPicker(null)} />}
        {action(saving ? 'Saving…' : 'Save invoice', () => { void save(); })}
        {action('Cancel', () => { setPicker(null); navigation.goBack(); }, true)}
      </View>}

      {invoices === undefined && <ActivityIndicator accessibilityLabel="Loading invoices" color={colors.primary} />}
      {invoices === null && <Text style={{ color: colors.error }}>Invoices could not be loaded. Reopen Collections to retry.</Text>}
      {mode === null && invoices?.length === 0 && <Text style={detail}>No invoices yet. Track an invoice to record its payments.</Text>}
      {invoices?.filter(row => mode === null || mode === row.id).map(row => (
        <View key={row.id} style={card}>
          <View style={styles.row}>
            <Text style={[...label, styles.grow]}>{row.customer} · {row.reference}</Text>
            <Text style={[styles.status, row.outstandingPaise === 0
              ? { color: colors.success, backgroundColor: colors.successLight }
              : row.dueOn < today
                ? { color: colors.error, backgroundColor: colors.errorLight }
                : { color: colors.textSecondary, backgroundColor: colors.surface }]}>
              {row.outstandingPaise === 0 ? 'Paid' : row.dueOn < today ? 'Overdue' : 'Open'}
            </Text>
          </View>
          <Text style={detail}>Due {formatDate(row.dueOn)} · {money(row.outstandingPaise)} remaining of {money(row.amountPaise)}</Text>
          {row.outstandingPaise > 0 && mode === null && action('Record receipt', () => navigation.navigate('Receipt', { invoiceId: row.id }), true)}
          {mode === row.id && <View style={styles.field}>
            <Text style={label}>Amount received (₹)</Text>
            <TextInput accessibilityLabel="Amount received" style={inputStyle} value={receipt} onChangeText={setReceipt} keyboardType="decimal-pad" maxLength={13} />
            {action(saving ? 'Saving…' : 'Save receipt', () => { void save(); })}
            {action('Cancel', () => navigation.goBack(), true)}
          </View>}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: layout.contentWidth, alignSelf: 'center', padding: layout.gutter, paddingBottom: layout.sectionGap, gap: layout.gap },
  card: { borderWidth: 1, borderRadius: layout.cardRadius, padding: layout.gutter, gap: layout.gap },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  grow: { flexGrow: 1, flexShrink: 1, flexBasis: 130 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: layout.gap },
  metric: { flexGrow: 1, flexBasis: 125, gap: 4 },
  metricAmount: { fontSize: 23, fontWeight: '700', fontVariant: ['tabular-nums'] },
  status: { borderRadius: layout.controlRadius, paddingHorizontal: 10, paddingVertical: 6, fontWeight: '600' },
  label: { fontSize: 15, fontWeight: '700' },
  field: { gap: 8 },
  input: { borderWidth: 1, borderRadius: layout.controlRadius, padding: layout.gap, minHeight: layout.touchTarget, fontSize: 16 },
  button: { minHeight: layout.touchTarget, padding: layout.gap, borderRadius: layout.controlRadius, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
