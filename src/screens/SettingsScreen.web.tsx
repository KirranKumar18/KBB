import { exportInventoryBackup } from '../services/inventoryBackup';
import { usesSharedInventory } from '../services/sharedInventory';
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch, Platform } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSQLiteContext } from 'expo-sqlite';
import * as FileSystem from 'expo-file-system/legacy';
import { useAppAlert } from '../components/AppAlert';
import { useTheme } from '../theme/ThemeContext';
import { useAppStore } from '../store/useAppStore';
import { useAuthStore } from '../store/useAuthStore';
import { hardDeleteAllData } from '../database/queries/reportQueries';
import { ConfirmDialog } from '../components';

export default function SettingsScreen({ navigation }: any) {
  const showAlert = useAppAlert();
  const db = useSQLiteContext();
  const { colors, isDark, toggleTheme } = useTheme();
  const { triggerRefresh } = useAppStore();
  const { user, signOut, isBoss } = useAuthStore();

  const [dbSize, setDbSize] = useState('');
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  useEffect(() => {
    loadStorageInfo();
  }, []);

  const loadStorageInfo = async () => {
    try {
      // Get DB file size
      const dbPath = db.databasePath;
      try {
        const fileInfo = await FileSystem.getInfoAsync(dbPath);
        if (fileInfo.exists && 'size' in fileInfo) {
          const sizeKB = (fileInfo.size / 1024).toFixed(1);
          const sizeMB = (fileInfo.size / (1024 * 1024)).toFixed(2);
          setDbSize(fileInfo.size > 1024 * 1024 ? `${sizeMB} MB` : `${sizeKB} KB`);
        }
      } catch {}
    } catch (err) {
      console.error('Load storage info error:', err);
    }
  };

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
      loadStorageInfo();
    } catch (err) {
      showAlert('Error', 'Failed to reset data.');
    }
  };

  const SettingRow = ({ icon, label, subtitle, onPress, rightElement }: {
    icon: keyof typeof MaterialCommunityIcons.glyphMap;
    label: string;
    subtitle?: string;
    onPress?: () => void;
    rightElement?: React.ReactNode;
  }) => (
    <TouchableOpacity
      style={[styles.settingRow, { borderBottomColor: colors.borderLight }]}
      onPress={onPress}
      disabled={!onPress && !rightElement}
      activeOpacity={onPress ? 0.7 : 1}
    >
      <View style={[styles.settingIcon, { backgroundColor: colors.surfaceElevated }]}>
        <MaterialCommunityIcons name={icon} size={20} color={colors.primary} />
      </View>
      <View style={styles.settingContent}>
        <Text style={[styles.settingLabel, { color: colors.text }]}>{label}</Text>
        {subtitle && <Text style={[styles.settingSubtitle, { color: colors.textTertiary }]}>{subtitle}</Text>}
      </View>
      {rightElement || (onPress && <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textTertiary} />)}
    </TouchableOpacity>
  );

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]} contentContainerStyle={styles.scrollContent}>
      {/* Account Info */}
      <Text style={[styles.sectionTitle, { color: colors.textTertiary }]}>Account</Text>
      <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.borderLight, padding: 16 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
            <View style={[styles.settingIcon, { backgroundColor: isBoss() ? colors.primary + '20' : colors.accent + '20' }]}>
              <MaterialCommunityIcons
                name={isBoss() ? 'shield-crown' : 'account-tie'}
                size={22}
                color={isBoss() ? colors.primary : colors.accent}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }} numberOfLines={1}>
                {user?.name || (user?.id.startsWith('demo-') ? 'Quick access' : user?.email) || 'Logged In'}
              </Text>
              <Text style={{ fontSize: 12, color: colors.textTertiary, marginTop: 2 }}>
                Signed in as {user?.role || 'User'}
              </Text>
            </View>
          </View>
        </View>

        <TouchableOpacity
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            paddingVertical: 10,
            borderRadius: 8,
            backgroundColor: colors.surfaceElevated,
            borderWidth: 1,
            borderColor: colors.borderLight,
            gap: 8,
          }}
          onPress={() => {
            showAlert('Sign Out', 'Are you sure you want to sign out?', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Sign Out', style: 'destructive', onPress: () => signOut() },
            ]);
          }}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons name="logout" size={16} color={colors.error} />
          <Text style={{ color: colors.error, fontSize: 13, fontWeight: '700' }}>Sign out</Text>
        </TouchableOpacity>
      </View>

      {/* Appearance */}
      <Text style={[styles.sectionTitle, { color: colors.textTertiary }]}>Appearance</Text>
      <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
        <SettingRow
          icon="theme-light-dark"
          label="Dark mode"
          subtitle={isDark ? 'Currently on' : 'Currently off'}
          rightElement={
            <Switch
              value={isDark}
              onValueChange={toggleTheme}
              trackColor={{ false: colors.border, true: colors.primaryLight }}
              thumbColor={isDark ? colors.primary : '#f4f3f4'}
            />
          }
        />
      </View>

      {/* Operations log & Audit (Boss only) */}
      {isBoss() && (
        <>
          <Text style={[styles.sectionTitle, { color: colors.textTertiary }]}>Activity</Text>
          <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
            <SettingRow
              icon="clipboard-text-clock-outline"
              label="Operations Log"
              subtitle="Review stock changes and deleted entries"
              onPress={() => navigation.navigate('OperationsLog')}
            />
          </View>
        </>
      )}

      {isBoss() && usesSharedInventory() && <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.borderLight, marginTop: 20 }]}>
        <SettingRow icon="account-check-outline" label="Staff access" subtitle="Approve managers for shared inventory" onPress={() => navigation.navigate('StaffAccess')} />
        <SettingRow icon="database-import-outline" label="Import device inventory" subtitle="Move existing records into an empty shared inventory" onPress={() => navigation.navigate('ImportInventory')} />
      </View>}
      {/* Data Management (Boss only) */}
      {isBoss() && (
        <>
          <Text style={[styles.sectionTitle, { color: colors.textTertiary }]}>Data</Text>
          <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
            <SettingRow
              icon="cube-outline"
              label="Raw material list"
              subtitle="Manage materials and stock alerts"
              onPress={() => navigation.navigate('ManagePreformTypes')}
            />
            <SettingRow
              icon="database-export-outline"
              label="Back up database"
              subtitle="Export .db file for safekeeping"
              onPress={handleBackup}
            />
            <SettingRow
              icon="harddisk"
              label="Manage storage"
              subtitle={dbSize ? `Database size: ${dbSize}` : 'View storage usage'}
              onPress={() => navigation.navigate('ManageStorage')}
            />
          </View>
        </>
      )}

      {/* Danger Zone (Boss only) */}
      {isBoss() && !usesSharedInventory() && (
        <>
          <Text style={[styles.sectionTitle, { color: colors.error }]}>Reset</Text>
          <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.error + '30' }]}>
            <SettingRow
              icon="delete-forever"
              label="Erase all data"
              subtitle="Delete everything and start fresh"
              onPress={() => setShowResetDialog(true)}
            />
          </View>
        </>
      )}

      {/* About */}
      <Text style={[styles.sectionTitle, { color: colors.textTertiary }]}>About</Text>
      <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.borderLight }]}>
        <SettingRow icon="information-outline" label="KB Beverages" subtitle="Version 1.0.0" />
      </View>

      <View style={{ height: 40 }} />

      {/* Reset Dialogs */}
      <ConfirmDialog
        visible={showResetDialog}
        title="Erase All Data?"
        message="This will permanently delete all purchases, sales, adjustments, and reports. This cannot be undone. Please backup your data first."
        confirmLabel="Continue"
        destructive
        icon="alert-circle-outline"
        onConfirm={handleFullReset}
        onCancel={() => setShowResetDialog(false)}
      />
      <ConfirmDialog
        visible={showResetConfirm}
        title="Are you absolutely sure?"
        message="ALL data will be permanently erased. Type DELETE to confirm."
        confirmLabel="ERASE EVERYTHING"
        destructive
        icon="delete-forever"
        onConfirm={confirmFullReset}
        onCancel={() => setShowResetConfirm(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 16 },
  sectionTitle: { fontSize: 15, fontFamily: 'Manrope_700Bold', marginBottom: 8, marginTop: 20, marginLeft: 4 },
  sectionCard: { borderRadius: 14, borderWidth: 1, overflow: 'hidden', marginBottom: 4 },
  settingRow: { flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 0.5, gap: 14 },
  settingIcon: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  settingContent: { flex: 1 },
  settingLabel: { fontSize: 16, fontWeight: '600' },
  settingSubtitle: { fontSize: 13, marginTop: 2 },

});
