import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { ConfirmDialog } from '../components';
import { useAppAlert } from '../components/AppAlert';
import { hardDeleteAllData } from '../database/queries/reportQueries';
import { exportInventoryBackup } from '../services/inventoryBackup';
import { usesSharedInventory } from '../services/sharedInventory';
import { useAppStore } from '../store/useAppStore';
import { useAuthStore } from '../store/useAuthStore';
import { useTheme } from '../theme/ThemeContext';

export default function SettingsScreen({ navigation }: any) {
  const showAlert = useAppAlert();
  const db = useSQLiteContext();
  const { colors, isDark, toggleTheme } = useTheme();
  const { triggerRefresh } = useAppStore();
  const { user, signOut, isBoss } = useAuthStore();

  const [showResetDialog, setShowResetDialog] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const handleBackup = async () => {
    try {
      await exportInventoryBackup(db);
    } catch (err) {
      showAlert('Error', 'Failed to create backup. ' + String(err));
    }
  };

  const handleFullReset = async () => {
    setShowResetDialog(false);
    setShowResetConfirm(true);
  };

  const confirmFullReset = async () => {
    try {
      await hardDeleteAllData(db);
      triggerRefresh();
      setShowResetConfirm(false);
      showAlert('Done', 'All data has been erased.');
    } catch (err) {
      showAlert('Error', 'Failed to reset data.');
    }
  };

  const owner = isBoss();
  const links = [
    { title: 'Operations log', icon: 'clipboard-text-clock-outline', route: 'OperationsLog' },
    { title: 'Raw material list', icon: 'package-variant', route: 'ManagePreformTypes' },
    { title: 'Storage and backup', icon: 'database-outline', route: 'ManageStorage' },
    ...(usesSharedInventory() ? [{ title: 'Staff access', icon: 'account-check-outline', route: 'StaffAccess' }, { title: 'Import device inventory', icon: 'database-import-outline', route: 'ImportInventory' }] : []),
  ];
  return <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 24, width: '100%', maxWidth: 600, alignSelf: 'center' }}>
    <View style={{ backgroundColor: colors.card, borderRadius: 20, padding: 20, flexDirection: 'row', alignItems: 'center', gap: 16 }}><View style={{ width: 50, height: 50, borderRadius: 17, backgroundColor: colors.accentLight, alignItems: 'center', justifyContent: 'center' }}><MaterialCommunityIcons name="account-outline" size={28} color={colors.accent} /></View><View style={{ flex: 1, gap: 5 }}><Text style={{ color: colors.text, fontSize: 19, fontWeight: '700' }}>{user?.name || (owner ? 'Owner' : 'Manager')}</Text><Text style={{ color: colors.textSecondary, fontSize: 13 }}>{user?.id.startsWith('demo-') ? 'Local demo account' : owner ? 'Owner account' : 'Manager account'}</Text></View></View>
    <View style={{ gap: 10 }}><Text style={{ color: colors.textSecondary, fontSize: 13, marginLeft: 4 }}>Appearance</Text><TouchableOpacity accessibilityRole="button" onPress={toggleTheme} style={{ minHeight: 68, padding: 18, borderRadius: 16, backgroundColor: colors.card, flexDirection: 'row', alignItems: 'center', gap: 14 }}><MaterialCommunityIcons name={isDark ? 'weather-night' : 'white-balance-sunny'} size={24} color={colors.primary} /><Text style={{ flex: 1, color: colors.text, fontSize: 16 }}>Theme</Text><Text style={{ color: colors.textSecondary }}>{isDark ? 'Dark' : 'Light'}</Text><MaterialCommunityIcons name="chevron-right" size={20} color={colors.textSecondary} /></TouchableOpacity></View>
    {owner && <View style={{ gap: 10 }}><Text style={{ color: colors.textSecondary, fontSize: 13, marginLeft: 4 }}>Manage your business</Text><View style={{ backgroundColor: colors.card, borderRadius: 18, overflow: 'hidden' }}>{links.map(link => <TouchableOpacity key={link.route} accessibilityRole="button" onPress={() => navigation.navigate(link.route)} style={{ minHeight: 64, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14 }}><MaterialCommunityIcons name={link.icon as any} size={23} color={colors.primary} /><Text style={{ color: colors.text, fontSize: 15, flex: 1 }}>{link.title}</Text><MaterialCommunityIcons name="chevron-right" size={20} color={colors.textTertiary} /></TouchableOpacity>)}<TouchableOpacity accessibilityRole="button" onPress={handleBackup} style={{ minHeight: 64, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14 }}><MaterialCommunityIcons name="database-export-outline" size={23} color={colors.primary} /><Text style={{ flex: 1, color: colors.text, fontSize: 15 }}>Export backup</Text></TouchableOpacity></View></View>}
    {owner && !usesSharedInventory() && <TouchableOpacity accessibilityRole="button" onPress={() => setShowResetDialog(true)} style={{ minHeight: 52, padding: 16, borderRadius: 14, backgroundColor: colors.card }}><Text style={{ color: colors.error, fontWeight: '600' }}>Reset demo data</Text></TouchableOpacity>}
    <TouchableOpacity accessibilityRole="button" onPress={() => { void signOut(); }} style={{ minHeight: 54, padding: 16, alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: 1, borderColor: colors.border }}><Text style={{ color: colors.text, fontSize: 16, fontWeight: '600' }}>Sign out</Text></TouchableOpacity>
    <Text style={{ color: colors.textTertiary, fontSize: 12, textAlign: 'center' }}>KB Beverages · 1.0.0</Text>
    <ConfirmDialog visible={showResetDialog} title="Reset demo data?" message="This clears the local demo inventory. Export a backup first if you need it." confirmLabel="Continue" destructive onConfirm={handleFullReset} onCancel={() => setShowResetDialog(false)} />
    <ConfirmDialog visible={showResetConfirm} title="Clear this device’s demo?" message="The local purchases, sales and stock records will be erased." confirmLabel="Reset demo" destructive onConfirm={confirmFullReset} onCancel={() => setShowResetConfirm(false)} />
  </ScrollView>;
}
