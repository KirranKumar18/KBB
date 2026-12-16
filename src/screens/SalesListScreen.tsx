import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import {
  View
} from 'react-native';
import { ConfirmDialog } from '../components';
import { useAppAlert } from '../components/AppAlert';
import MobileRecordList from '../components/mobile-record-list';
import RecordRow from '../components/RecordRow';
import { getCaseProductConfig } from '../constants/cases';
import { getAllPreformTypes } from '../database/queries/preformTypeQueries';
import { getSales, softDeleteSale } from '../database/queries/salesQueries';
import { useAppStore } from '../store/useAppStore';
import { useTheme } from '../theme/ThemeContext';
import { PreformType, SaleWithType } from '../types';
import { formatDate } from '../utils/dateHelpers';
import { formatCurrency } from '../utils/formatCurrency';
import { readSaleDetails } from '../utils/saleDetails';

export default function SalesListScreen({ navigation }: any) {
  const showAlert = useAppAlert();
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { saleFilter, refreshKey, triggerRefresh } = useAppStore();

  const [sales, setSales] = useState<SaleWithType[]>([]);
  const [preformTypes, setPreformTypes] = useState<PreformType[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [recordState, setRecordState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [searchText, setSearchText] = useState('');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const loadSales = useCallback(async () => {
    try {
      const allTypes = await getAllPreformTypes(db);
      const bottleTypes = allTypes.filter(
        t => t.name.toLowerCase().includes('bottle') && !t.name.toLowerCase().startsWith('label')
      );
      setPreformTypes(bottleTypes);
      const data = await getSales(db, { ...saleFilter, searchText: searchText.trim(), preformTypeId: selectedTypeFilter }, 100, 0);
      setSales(data);
      setRecordState('ready');
    } catch (err) {
      setRecordState('error');
    }
  }, [db, saleFilter, searchText, selectedTypeFilter]);

  useEffect(() => { loadSales(); }, [loadSales, refreshKey]);

  const onRefresh = async () => { setRefreshing(true); await loadSales(); setRefreshing(false); };

  const handleDelete = async () => {
    if (deleteId === null) return;
    try {
      await softDeleteSale(db, deleteId);
      triggerRefresh();
      setDeleteId(null);
    } catch (error) { showAlert('Could not delete sale', error instanceof Error ? error.message : 'Please try again.'); }
  };

  const renderItem = ({ item }: { item: SaleWithType }) => {
    const pack = getCaseProductConfig(item.preform_name)?.bottlesPerCase;
    const qty = (item.quantity / (pack ?? 1)).toLocaleString('en-IN', { maximumFractionDigits: 3 });
    return (
      <RecordRow
        title={item.preform_name}
        detail={[item.customer, readSaleDetails(item.notes).billNo, formatDate(item.date)].filter(Boolean).join(' · ')}
        value={formatCurrency(item.total)}
        caption={qty + (pack ? ' cases' : ' units')}
        onPress={() => navigation.navigate('EditSale', { saleId: item.id })}
        onDelete={() => setDeleteId(item.id)}
      />
    );
  };

  return <View style={{ flex: 1, backgroundColor: colors.background }}>
    <MobileRecordList data={sales} renderItem={renderItem} search={searchText} onSearch={setSearchText} types={preformTypes} selectedId={selectedTypeFilter} onSelect={setSelectedTypeFilter} onAdd={() => navigation.navigate('AddSale')} action="Add sale" refreshing={refreshing} onRefresh={onRefresh} status={recordState} />
    <ConfirmDialog visible={deleteId !== null} title="Delete sale?" message="This keeps the entry in the operations log and updates stock." confirmLabel="Delete" destructive onConfirm={handleDelete} onCancel={() => setDeleteId(null)} />
  </View>;
}
