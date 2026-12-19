import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useTheme } from '../theme';
import { formatCurrency, formatNumber } from '../utils/formatCurrency';
import { formatDate } from '../utils/dateHelpers';
import type { BillPreview } from './TransactionFormLayout.types';

export function MobileForm({ children, label, onSave, saving, disabled, total, summary }: {
  children: React.ReactNode; label: string; onSave: () => void; saving?: boolean; disabled?: boolean;
  total?: number; summary?: string;
}) {
  const { colors } = useTheme();
  return <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={s.page}>
      {children}
    </ScrollView>
    <View style={[s.footer, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}>
      <View style={s.footerInner}>
      {total !== undefined && <View style={s.footerTotal}><Text style={{ color: colors.textSecondary, fontSize: 12 }}>Total</Text><Text style={{ color: colors.text, fontSize: 22, fontWeight: '700' }}>{formatCurrency(Number.isFinite(total) ? total : 0)}</Text></View>}
      {!!summary && <Text style={{ color: colors.textSecondary, lineHeight: 21 }}>{summary}</Text>}
      <Pressable accessibilityRole="button" disabled={saving || disabled} accessibilityState={{ disabled: !!(saving || disabled), busy: !!saving }} onPress={onSave}
        style={({ pressed }) => [s.primary, { backgroundColor: colors.primary, opacity: saving || disabled ? 0.5 : pressed ? 0.8 : 1 }]}>
        {saving && <ActivityIndicator color="#FFF" />}<Text style={{ color: '#FFF', fontWeight: '700', fontSize: 16 }}>{saving ? 'Saving…' : label}</Text>
      </Pressable>
      </View>
    </View>
  </KeyboardAvoidingView>;
}

export function MobileSection({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  const { colors } = useTheme();
  return <View style={[s.section, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
    <View style={{ gap: 5 }}><Text accessibilityRole="header" style={{ color: colors.text, fontSize: 17, fontWeight: '700' }}>{title}</Text>{!!hint && <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 20 }}>{hint}</Text>}</View>
    {children}
  </View>;
}

export function OptionalDetails({ title, children }: { title: string; children: React.ReactNode }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  return <View style={{ gap: open ? 14 : 0 }}>
    <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ expanded: open }}
      onPress={() => setOpen(value => !value)} style={s.billButton}>
      <Text style={{ flex: 1, color: colors.textSecondary, fontWeight: '600' }}>{title}</Text>
      <Icon name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textSecondary} />
    </Pressable>
    {open && children}
  </View>;
}

export function MobileField({ label, suffix, ...props }: TextInputProps & { label: string; suffix?: string }) {
  const { colors } = useTheme();
  return <View style={{ gap: 8 }}>
    <Text style={{ color: colors.textSecondary, fontSize: 13, fontWeight: '600' }}>{label}</Text>
    <View style={[s.inputRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <TextInput {...props} accessibilityLabel={props.accessibilityLabel ?? label} placeholderTextColor={colors.textTertiary}
        style={[s.input, { color: colors.text, minHeight: props.multiline ? 88 : 52 }, props.style]} />
      {!!suffix && <Text style={{ color: colors.textSecondary, paddingRight: 14 }}>{suffix}</Text>}
    </View>
  </View>;
}

export function MobileChoice({ label, selected, onPress, disabled }: { label: string; selected: boolean; onPress: () => void; disabled?: boolean }) {
  const { colors } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected, disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [s.choice, { backgroundColor: selected ? colors.primary : colors.surface, borderColor: selected ? colors.primary : colors.border, opacity: pressed ? 0.7 : 1 }]}>
    {selected && <Icon name="check" color="#FFF" size={17} />}<Text style={{ color: selected ? '#FFF' : colors.text, fontSize: 14, fontWeight: '600', flexShrink: 1 }}>{label}</Text>
  </Pressable>;
}

export function MobileDateButton({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
  const { colors } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${formatDate(value)}`} onPress={onPress} style={[s.date, { borderColor: colors.border }]}>
    <Icon name="calendar-blank-outline" size={22} color={colors.primary} /><View style={{ flex: 1, gap: 4 }}><Text style={{ color: colors.textSecondary, fontSize: 12 }}>{label}</Text><Text style={{ color: colors.text, fontSize: 16 }}>{formatDate(value)}</Text></View><Icon name="chevron-down" size={20} color={colors.textSecondary} />
  </Pressable>;
}

export function MobileBill({ bill }: { bill: BillPreview }) {
  const [open, setOpen] = useState(false);
  const { colors } = useTheme();
  return <View style={[s.section, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(value => !value)} style={s.billButton}>
      <Icon name="receipt-text-outline" size={23} color={colors.primary} /><View style={{ flex: 1, gap: 4 }}><Text style={{ color: colors.text, fontSize: 16, fontWeight: '600' }}>Bill summary</Text><Text style={{ color: colors.textSecondary, fontSize: 13 }}>{open ? 'Hide details' : 'Review before saving'}</Text></View><Icon name={open ? 'chevron-up' : 'chevron-down'} size={21} color={colors.textSecondary} />
    </Pressable>
    {open && <View style={{ gap: 14 }}>
      <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{formatDate(bill.date)}{bill.party.trim() ? ` · ${bill.party.trim()}` : ''}</Text>
      {!!bill.billNo?.trim() && <Text style={{ color: colors.textSecondary }}>Bill {bill.billNo.trim()}</Text>}
      {!!bill.vehicleNo?.trim() && <Text style={{ color: colors.textSecondary }}>Vehicle {bill.vehicleNo.trim()}</Text>}
      {bill.lines.map((line, index) => <View key={`${line.name}-${index}`} style={{ gap: 6, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.borderLight, paddingTop: 14 }}>
        <Text style={{ color: colors.text, fontWeight: '600' }}>{line.name}</Text>
        <Text style={{ color: colors.textSecondary, lineHeight: 21 }}>{formatNumber(Number.isFinite(line.quantity) ? line.quantity : 0)} {line.unit} × {formatCurrency(Number.isFinite(line.rate) ? line.rate : 0)}</Text>
        <Text style={{ color: colors.text, fontWeight: '700' }}>{formatCurrency(Number.isFinite(line.amount) ? line.amount : 0)}</Text>
        {!!line.detail && <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{line.detail}</Text>}
      </View>)}
      {bill.charges && <View style={{ gap: 8 }}><Text style={{ color: colors.text }}>Bottle subtotal {formatCurrency(bill.charges.subtotal)}</Text><Text style={{ color: colors.text }}>GST ({bill.charges.gstPercent}%) {formatCurrency(bill.charges.gstAmount)}</Text><Text style={{ color: colors.text }}>Transport {formatCurrency(bill.charges.transportCost)}</Text><Text style={{ color: colors.text, fontWeight: '700' }}>Total {formatCurrency(bill.total)}</Text></View>}
      {!bill.lines.length && <Text style={{ color: colors.textSecondary }}>Select an item to see bill details.</Text>}
      {!!bill.notes?.trim() && <Text style={{ color: colors.textSecondary, lineHeight: 21 }}>{bill.notes.trim()}</Text>}
    </View>}
  </View>;
}

const s = StyleSheet.create({
  page: { padding: 16, paddingBottom: 24, gap: 16, width: '100%', maxWidth: 600, alignSelf: 'center' },
  section: { padding: 16, borderRadius: 14, borderWidth: 1, gap: 14 },
  inputRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12 },
  input: { flex: 1, minWidth: 0, paddingHorizontal: 14, paddingVertical: 12, fontSize: 17 },
  choice: { minHeight: 48, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
  date: { flexDirection: 'row', gap: 12, alignItems: 'center', padding: 14, minHeight: 64, borderWidth: 1, borderRadius: 12 },
  footer: { paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: 1 },
  footerInner: { width: '100%', maxWidth: 568, alignSelf: 'center', gap: 8 },
  footerTotal: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  primary: { minHeight: 52, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 12 },
  billButton: { flexDirection: 'row', minHeight: 48, alignItems: 'center', gap: 12 },
});
