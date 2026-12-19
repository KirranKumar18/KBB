import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import {
  View
} from 'react-native';
import { ConfirmDialog } from '../components';
import RecordRow from '../components/RecordRow';
import MobileRecordList from '../components/mobile-record-list';
import { getAllPreformTypes } from '../database/queries/preformTypeQueries';
import { getPurchases, softDeletePurchase } from '../database/queries/purchaseQueries';
import { useAppStore } from '../store/useAppStore';
import { useTheme } from '../theme/ThemeContext';
import { PreformType, PurchaseWithType } from '../types';
import { formatDate } from '../utils/dateHelpers';
import { formatCurrency } from '../utils/formatCurrency';
import { isFinishedBottle } from '../utils/materials';

export default function PurchaseListScreen({ navigation }: any) {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { purchaseFilter, setPurchaseFilter, refreshKey, triggerRefresh } = useAppStore();

  const [purchases, setPurchases] = useState<PurchaseWithType[]>([]);
  const [preformTypes, setPreformTypes] = useState<PreformType[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [recordState, setRecordState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [searchText, setSearchText] = useState('');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const loadPurchases = useCallback(async () => {
    try {
      const types = await getAllPreformTypes(db);
      setPreformTypes(types.filter(type => !isFinishedBottle(type.name)));
      const data = await getPurchases(db, {
        ...purchaseFilter,
        searchText,
        preformTypeId: selectedTypeFilter,
      }, 100, 0);
      setPurchases(data.filter(item => !isFinishedBottle(item.preform_name)));
      setRecordState('ready');
    } catch (err) {
      setRecordState('error');
    }
  }, [db, purchaseFilter, searchText, selectedTypeFilter]);

  useEffect(() => {
    loadPurchases();
  }, [loadPurchases, refreshKey]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadPurchases();
    setRefreshing(false);
  };

  const handleDelete = async () => {
    if (deleteId === null) return;
    try {
      await softDeletePurchase(db, deleteId);
      triggerRefresh();
      setDeleteId(null);
    } catch (err) {
      console.error('Delete purchase error:', err);
    }
  };

  const renderItem = ({ item }: { item: PurchaseWithType }) => {
    const capPack = item.preform_name.toLowerCase() === 'cap' ? Number(item.notes.match(/Cap boxes: [\d.]+ @ (5000|5500) pieces\/box/)?.[1]) : 0;
    const pack = capPack || 1;
    const qty = (item.quantity / (pack ?? 1)).toLocaleString('en-IN', { maximumFractionDigits: 3 });
    return (
      <RecordRow
        title={item.preform_name}
        detail={[item.supplier, formatDate(item.date)].filter(Boolean).join(' · ')}
        value={formatCurrency(item.total)}
        caption={capPack ? qty + ' boxes · ' + item.quantity.toLocaleString('en-IN') + ' pieces' : 'Qty ' + qty}
        onPress={() => navigation.navigate('EditPurchase', { purchaseId: item.id })}
        onDelete={() => setDeleteId(item.id)}
      />
    );
  };

  return <View style={{ flex: 1, backgroundColor: colors.background }}>
    <MobileRecordList data={purchases} renderItem={renderItem} search={searchText} onSearch={setSearchText} types={preformTypes} selectedId={selectedTypeFilter} onSelect={setSelectedTypeFilter} onAdd={() => navigation.navigate('AddPurchase', { preformTypeId: selectedTypeFilter, materialName: preformTypes.find(type => type.id === selectedTypeFilter)?.name })} action="Add purchase" refreshing={refreshing} onRefresh={onRefresh} status={recordState} />
    <ConfirmDialog visible={deleteId !== null} title="Delete purchase?" message="This keeps the entry in the operations log and updates stock." confirmLabel="Delete" destructive onConfirm={handleDelete} onCancel={() => setDeleteId(null)} />
  </View>;
}
