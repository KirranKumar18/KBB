import React from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { useInventoryConnection } from '../services/inventoryConnection';
import { syncWithCloud } from '../services/syncService';
import { usesSharedInventory } from '../services/sharedInventory';
import { useAuthStore } from '../store/useAuthStore';
import { useTheme } from '../theme';

export default function InventoryConnection({ children }: { children: React.ReactNode }) {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { state, hydrated, message } = useInventoryConnection();
  if (!usesSharedInventory()) return <>{children}</>;
  const retry = () => {
    useInventoryConnection.setState({ state: 'connecting', message: null });
    void syncWithCloud(db).catch(() => {});
  };
  if (!hydrated) return <View style={{ flex: 1, padding: 28, alignItems: 'center', justifyContent: 'center', gap: 16, backgroundColor: colors.background }}>
    {state === 'connecting' ? <ActivityIndicator color={colors.primary} /> : null}
    <Text accessibilityRole="header" style={{ fontSize: 22, fontWeight: '700', color: colors.text }}>Shared inventory</Text>
    <Text accessibilityLiveRegion="polite" style={{ maxWidth: 420, textAlign: 'center', lineHeight: 22, color: colors.textSecondary }}>{message || 'Connecting to your business stock…'}</Text>
    {state !== 'connecting' && <Pressable accessibilityRole="button" onPress={retry} style={{ padding: 14, minWidth: 150, borderRadius: 10, backgroundColor: colors.primary }}><Text style={{ color: '#FFF', textAlign: 'center', fontWeight: '600' }}>Try again</Text></Pressable>}
    <Pressable accessibilityRole="button" onPress={() => { void useAuthStore.getState().signOut(); }} style={{ padding: 14 }}><Text style={{ color: colors.textSecondary }}>Sign out</Text></Pressable>
  </View>;
  return <View style={{ flex: 1 }}>
    {state !== 'live' && <View style={{ paddingHorizontal: 16, paddingVertical: 9, backgroundColor: colors.warningLight, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Text accessibilityLiveRegion="polite" style={{ flex: 1, color: colors.warning, fontSize: 13 }}>{message || 'Checking shared inventory…'}</Text>
      <Pressable accessibilityRole="button" onPress={retry} style={{ padding: 8 }}><Text style={{ color: colors.warning, fontWeight: '700' }}>Retry</Text></Pressable>
    </View>}
    {children}
  </View>;
}
