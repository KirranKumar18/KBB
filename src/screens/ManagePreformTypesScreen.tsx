import { isFinishedBottle } from '../utils/materials';
import { useAppAlert } from '../components/AppAlert';
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput, Alert, Platform } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSQLiteContext } from 'expo-sqlite';
import { useTheme } from '../theme/ThemeContext';
import { useAppStore } from '../store/useAppStore';
import { getAllPreformTypesIncludingInactive, addPreformType, updatePreformType, deactivatePreformType, reactivatePreformType } from '../database/queries/preformTypeQueries';
import { PreformType } from '../types';
import { ConfirmDialog } from '../components';

export default function ManagePreformTypesScreen() {
  const showAlert = useAppAlert();
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { triggerRefresh } = useAppStore();

  const [types, setTypes] = useState<PreformType[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newThreshold, setNewThreshold] = useState('500');
  const [editId, setEditId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [editThreshold, setEditThreshold] = useState('');
  const [deactivateId, setDeactivateId] = useState<number | null>(null);

  const load = async () => {
    const data = await getAllPreformTypesIncludingInactive(db);
    setTypes(data.filter(item => !isFinishedBottle(item.name)));
  };

  const refreshKey = useAppStore(state => state.refreshKey);
  useEffect(() => { void load(); }, [db, refreshKey]);

  const handleAdd = async () => {
    if (!newName.trim()) { showAlert('Error', 'Enter a name.'); return; }
    if (isFinishedBottle(newName)) { showAlert('Raw materials only', 'Finished bottles are managed through production.'); return; }
    try {
      await addPreformType(db, newName.trim(), 'units', parseInt(newThreshold) || 500);
      triggerRefresh();
      setNewName('');
      setNewThreshold('500');
      setShowAdd(false);
      await load();
    } catch (error) { showAlert('Could not update inventory item', error instanceof Error ? error.message : 'Please try again.'); }
  };

  const handleUpdate = async () => {
    if (editId === null || !editName.trim()) return;
    if (isFinishedBottle(editName)) { showAlert('Raw materials only', 'Use a raw material name.'); return; }
    try {
      await updatePreformType(db, editId, { name: editName.trim(), low_stock_threshold: parseInt(editThreshold) || 500 });
      triggerRefresh();
      setEditId(null);
      await load();
    } catch (error) { showAlert('Could not update inventory item', error instanceof Error ? error.message : 'Please try again.'); }
  };

  const handleDeactivate = async () => {
    if (deactivateId === null) return;
    try {
      await deactivatePreformType(db, deactivateId);
      triggerRefresh();
      setDeactivateId(null);
      await load();
    } catch (error) { showAlert('Could not update inventory item', error instanceof Error ? error.message : 'Please try again.'); }
  };

  const handleReactivate = async (id: number) => {
    try {
      await reactivatePreformType(db, id);
      triggerRefresh();
      await load();
    } catch (error) { showAlert('Could not update inventory item', error instanceof Error ? error.message : 'Please try again.'); }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={types}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <Text style={[styles.description, { color: colors.textSecondary }]}>
            Set low-stock alerts or hide unused items. Hidden items stay in past records.
          </Text>
        }
        renderItem={({ item }) => (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.borderLight, opacity: item.active ? 1 : 0.6 }]}>
            {editId === item.id ? (
              <View>
                <TextInput style={[styles.input, { backgroundColor: colors.surfaceElevated, borderColor: colors.border, color: colors.text }]} value={editName} onChangeText={setEditName} placeholder="Name" placeholderTextColor={colors.textTertiary} />
                <TextInput style={[styles.input, { backgroundColor: colors.surfaceElevated, borderColor: colors.border, color: colors.text, marginTop: 8 }]} value={editThreshold} onChangeText={setEditThreshold} placeholder="Low stock threshold" placeholderTextColor={colors.textTertiary} keyboardType="numeric" />
                <View style={styles.editActions}>
                  <TouchableOpacity style={[styles.editBtn, { backgroundColor: colors.primary }]} onPress={handleUpdate}>
                    <Text style={{ color: '#FFF', fontWeight: '600' }}>Save</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.editBtn, { borderColor: colors.border, borderWidth: 1 }]} onPress={() => setEditId(null)}>
                    <Text style={{ color: colors.textSecondary, fontWeight: '600' }}>Cancel</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View style={styles.cardRow}>
                <View style={styles.cardInfo}>
                  <Text style={[styles.cardName, { color: colors.text }]}>{item.name}</Text>
                  <Text style={[styles.cardMeta, { color: colors.textTertiary }]}>
                    Threshold: {item.low_stock_threshold} • {item.active ? 'Active' : 'Inactive'}
                  </Text>
                </View>
                <View style={styles.cardActions}>
                  <TouchableOpacity style={styles.action} accessibilityLabel={"Edit " + item.name} onPress={() => { setEditId(item.id); setEditName(item.name); setEditThreshold(String(item.low_stock_threshold)); }}>
                    <MaterialCommunityIcons name="pencil-outline" size={20} color={colors.primary} />
                  </TouchableOpacity>
                  {item.active ? (
                    <TouchableOpacity style={styles.action} accessibilityLabel={"Deactivate " + item.name} onPress={() => setDeactivateId(item.id)}>
                      <MaterialCommunityIcons name="eye-off-outline" size={20} color={colors.warning} />
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity style={styles.action} accessibilityLabel={"Reactivate " + item.name} onPress={() => handleReactivate(item.id)}>
                      <MaterialCommunityIcons name="eye-outline" size={20} color={colors.success} />
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            )}
          </View>
        )}
        ListFooterComponent={
          showAdd ? (
            <View style={[styles.addCard, { backgroundColor: colors.card, borderColor: colors.primary }]}>
              <TextInput style={[styles.input, { backgroundColor: colors.surfaceElevated, borderColor: colors.border, color: colors.text }]} value={newName} onChangeText={setNewName} placeholder="e.g., Carton" placeholderTextColor={colors.textTertiary} autoFocus />
              <TextInput style={[styles.input, { backgroundColor: colors.surfaceElevated, borderColor: colors.border, color: colors.text, marginTop: 8 }]} value={newThreshold} onChangeText={setNewThreshold} placeholder="Low stock threshold" placeholderTextColor={colors.textTertiary} keyboardType="numeric" />
              <View style={styles.editActions}>
                <TouchableOpacity style={[styles.editBtn, { backgroundColor: colors.primary }]} onPress={handleAdd}>
                  <Text style={{ color: '#FFF', fontWeight: '600' }}>Add</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.editBtn, { borderColor: colors.border, borderWidth: 1 }]} onPress={() => setShowAdd(false)}>
                  <Text style={{ color: colors.textSecondary, fontWeight: '600' }}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <TouchableOpacity style={[styles.addBtn, { borderColor: colors.primary }]} onPress={() => setShowAdd(true)}>
              <MaterialCommunityIcons name="plus-circle-outline" size={20} color={colors.primary} />
              <Text style={[styles.addBtnText, { color: colors.primary }]}>Add size</Text>
            </TouchableOpacity>
          )
        }
      />

      <ConfirmDialog visible={deactivateId !== null} title="Deactivate Size?" message="This size won't appear in new entries but existing data is preserved." confirmLabel="Deactivate" icon="eye-off-outline" onConfirm={handleDeactivate} onCancel={() => setDeactivateId(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  listContent: { padding: 16 },
  description: { fontSize: 14, lineHeight: 20, marginBottom: 16 },
  card: { borderRadius: 14, padding: 16, marginBottom: 10, borderWidth: 1 },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardInfo: { flex: 1 },
  cardName: { fontSize: 16, fontFamily: 'Manrope_700Bold' },
  cardMeta: { fontSize: 13, marginTop: 4 },
  cardActions: { flexDirection: 'row' },
  action: { minHeight: 48, width: 48, alignItems: 'center', justifyContent: 'center' },
  input: { borderWidth: 1, borderRadius: 10, padding: 12, fontSize: 15 },
  editActions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  editBtn: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 10 },
  addCard: { borderRadius: 14, padding: 16, borderWidth: 1.5, marginTop: 8 },
  addBtn: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', padding: 16, borderRadius: 14, borderWidth: 1.5, gap: 8, marginTop: 8 },
  addBtnText: { fontSize: 15, fontWeight: '600' },
});
