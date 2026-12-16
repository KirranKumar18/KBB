import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { useTheme } from '../theme';
import { importDeviceInventory, readDeviceInventory } from '../services/legacyInventory';
import { usesSharedInventory } from '../services/sharedInventory';

export default function ImportInventoryScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const [inventory, setInventory] = useState<Record<string, object[]> | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => { readDeviceInventory().then(setInventory).catch(() => setMessage('Couldn’t read the old device inventory. Your records have not been changed.')); }, []);
  const entries = inventory ? ['purchases', 'sales', 'stock_adjustments', 'case_conversions'].reduce((sum, key) => sum + inventory[key].length, 0) : 0;
  const save = async () => {
    if (!inventory || saving) return;
    setSaving(true); setMessage(null);
    try { await importDeviceInventory(db, inventory); setDone(true); setMessage('Device inventory is now shared with your approved staff. The original device database has been kept.'); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Import failed. Your device records have been kept.'); }
    finally { setSaving(false); }
  };
  return <ScrollView contentContainerStyle={{ padding: 20, gap: 18, width: '100%', maxWidth: 720, alignSelf: 'center' }}>
    <Text style={{ color: colors.textSecondary, lineHeight: 23 }}>Use this once, on the owner’s device that holds the existing stock. Import is available only while shared inventory has no transactions. This avoids duplicating records from several devices.</Text>
    {!inventory && !message && <ActivityIndicator color={colors.primary} />}
    {inventory && <View style={{ backgroundColor: colors.card, padding: 18, borderRadius: 12, gap: 12 }}>
      {([['purchases','Purchases'],['sales','Sales'],['stock_adjustments','Stock changes'],['case_conversions','Conversions']] as const).map(([key, label]) => <View key={key} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 16 }}><Text style={{ color: colors.textSecondary }}>{label}</Text><Text style={{ color: colors.text, fontWeight: '600' }}>{inventory[key].length}</Text></View>)}
    </View>}
    {inventory && !entries && <Text style={{ color: colors.textSecondary }}>No old inventory transactions were found on this device.</Text>}
    {message && <Text accessibilityLiveRegion="polite" style={{ color: done ? colors.success : colors.error, lineHeight: 22 }}>{message}</Text>}
    {entries > 0 && !done && <Pressable accessibilityRole="button" disabled={saving || !usesSharedInventory()} onPress={() => { void save(); }} style={{ minHeight: 50, backgroundColor: colors.primary, borderRadius: 12, padding: 14, opacity: saving ? 0.6 : 1 }}><Text style={{ color: '#FFF', textAlign: 'center', fontWeight: '600' }}>{saving ? 'Importing…' : 'Import this device’s inventory'}</Text></Pressable>}
  </ScrollView>;
}
