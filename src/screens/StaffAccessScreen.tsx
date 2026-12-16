import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { supabase } from '../services/supabase';
import { commitInventoryMutation, usesSharedInventory } from '../services/sharedInventory';
import { useTheme } from '../theme';

type Member = { id: string; email: string; role: string; active: boolean };

export default function StaffAccessScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(async () => {
    if (!usesSharedInventory()) { setError('Sign in with the owner account to manage shared staff access.'); return; }
    try {
      const { data, error } = await supabase.rpc('kbb_staff_members');
      if (error) throw error;
      setMembers(data); setError(null);
    } catch (error) { setError(error instanceof Error ? error.message : 'Could not load staff. Check your connection and retry.'); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const change = async (member: Member) => {
    setBusy(member.id);
    try { await commitInventoryMutation(db, 'staff_access', { userId: member.id, active: !member.active }); await load(); }
    catch (error) { setError(error instanceof Error ? error.message : 'Staff access could not be changed.'); }
    finally { setBusy(null); }
  };
  return <ScrollView contentContainerStyle={{ padding: 16, gap: 16, width: '100%', maxWidth: 720, alignSelf: 'center' }}>
    <Text style={{ color: colors.textSecondary, lineHeight: 22 }}>Approve staff accounts to share business inventory. New accounts start without access.</Text>
    {error && <View style={{ gap: 8 }}><Text accessibilityRole="alert" style={{ color: colors.error }}>{error}</Text><Pressable accessibilityRole="button" onPress={() => { void load(); }} style={{ padding: 12 }}><Text style={{ color: colors.primary }}>Try again</Text></Pressable></View>}
    {members === null && !error && <ActivityIndicator color={colors.primary} />}
    {members?.map(member => <View key={member.id} style={{ backgroundColor: colors.card, padding: 16, borderRadius: 12, gap: 12 }}>
      <Text style={{ color: colors.text, fontSize: 16, fontWeight: '600' }}>{member.email}</Text>
      <Text style={{ color: colors.textSecondary }}>{member.role === 'boss' ? 'Owner' : member.active ? 'Manager · Active' : 'Manager · Awaiting approval'}</Text>
      {member.role === 'manager' && <Pressable accessibilityRole="button" disabled={busy !== null} onPress={() => { void change(member); }} style={{ minHeight: 48, padding: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 10, alignItems: 'center' }}><Text style={{ color: member.active ? colors.error : colors.primary, fontWeight: '600' }}>{busy === member.id ? 'Saving…' : member.active ? 'Remove access' : 'Approve access'}</Text></Pressable>}
    </View>)}
  </ScrollView>;
}
