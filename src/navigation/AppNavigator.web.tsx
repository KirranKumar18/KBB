import StaffAccessScreen from '../screens/StaffAccessScreen';
import ImportInventoryScreen from '../screens/ImportInventoryScreen';
import { WebFrame, WebAuthFrame } from '../web/WebFrame';
import React from 'react';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AccessibilityInfo, View, ActivityIndicator, Pressable, Platform } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { useAuthStore } from '../store/useAuthStore';
import { availableGroups, type FeatureName } from './features';
import FeaturesScreen from '../screens/FeaturesScreen';
import StockScreen from '../screens/StockScreen';
// Screens
import LoginScreen from '../screens/LoginScreen';
import DashboardScreen from '../screens/DashboardScreen';
import PurchaseListScreen from '../screens/PurchaseListScreen';
import AddPurchaseScreen from '../screens/AddPurchaseScreen';
import EditPurchaseScreen from '../screens/EditPurchaseScreen';
import SalesListScreen from '../screens/SalesListScreen';
import AddSaleScreen from '../screens/AddSaleScreen';
import EditSaleScreen from '../screens/EditSaleScreen';
import StockAdjustmentScreen from '../screens/StockAdjustmentScreen';
import ReportsScreen from '../screens/ReportsScreen';
import SettingsScreen from '../screens/SettingsScreen';
import ManagePreformTypesScreen from '../screens/ManagePreformTypesScreen';
import ManageStorageScreen from '../screens/ManageStorageScreen';
import OperationsLogScreen from '../screens/OperationsLogScreen';
import InventoryPlanningScreen from '../screens/InventoryPlanningScreen';
import CollectionsScreen from '../screens/CollectionsScreen';

const paths: Record<FeatureName, string> = {
  StaffAccess: 'settings/staff', ImportInventory: 'settings/import', Materials: 'inventory/materials',
  InventoryPlanning: 'inventory/reorder', ProductionPlan: 'production/planner',
  StockAdjustment: 'inventory/adjust',
  AddSale: 'sales/new', SalesList: 'sales', AddPurchase: 'purchases/new', PurchaseList: 'purchases',
  Reports: 'reports', Collections: 'collections',
  Settings: 'settings', ManagePreformTypes: 'settings/items', ManageStorage: 'settings/storage',
  OperationsLog: 'activity',
};

const Stack = createNativeStackNavigator();
const features: Record<FeatureName, React.ComponentType<any>> = {
  Materials: StockScreen,
  InventoryPlanning: InventoryPlanningScreen, ProductionPlan: InventoryPlanningScreen,
  StockAdjustment: StockAdjustmentScreen,
  AddSale: AddSaleScreen, SalesList: SalesListScreen, AddPurchase: AddPurchaseScreen,
  PurchaseList: PurchaseListScreen, Reports: ReportsScreen, Collections: CollectionsScreen,
  Settings: SettingsScreen,
  ManagePreformTypes: ManagePreformTypesScreen, ManageStorage: ManageStorageScreen,
  OperationsLog: OperationsLogScreen, StaffAccess: StaffAccessScreen, ImportInventory: ImportInventoryScreen,
};

export default function AppNavigator() {
  const { colors, isDark } = useTheme();
  const { isAuthenticated, isBoss } = useAuthStore();
  const boss = isBoss();
  const linking = React.useMemo(() => ({
    prefixes: [],
    config: {
      screens: isAuthenticated ? {
        Dashboard: '', Features: 'features', NewPlan: 'production/planner/new',
        ...Object.fromEntries(availableGroups(boss).flatMap(group => group.items).map(item => [item.name, paths[item.name]])),
        EditSale: { path: 'sales/:saleId/edit', parse: { saleId: Number } },
        ...(boss ? {
          EditPurchase: { path: 'purchases/:purchaseId/edit', parse: { purchaseId: Number } },
          NewInvoice: 'collections/new',
          Receipt: { path: 'collections/:invoiceId/receipt', parse: { invoiceId: Number } },
        } : {}),
      } : { SignIn: '', Register: 'register' },
    },
  }), [boss, isAuthenticated]);

const base = isDark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors, background: colors.background, card: colors.surface,
      text: colors.text, border: colors.border, primary: colors.primary,
    },
  };

  const [reduceMotion, setReduceMotion] = React.useState(true);
  React.useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => listener.remove();
  }, []);

  if (!isAuthenticated) {
    return (
      <NavigationContainer theme={navTheme} key="auth" linking={linking}>
        <Stack.Navigator screenLayout={({ children }) => <WebAuthFrame>{children}</WebAuthFrame>} screenOptions={{ headerShown: false, animation: 'none' }}>
          <Stack.Screen name="SignIn" component={LoginScreen} options={{ title: 'KB Beverages' }} />
          <Stack.Screen name="Register" component={LoginScreen} options={{ title: 'New staff account' }} />
        </Stack.Navigator>
      </NavigationContainer>
    );
  }

  return (
    <NavigationContainer theme={navTheme} key="workspace" linking={linking}>
      <Stack.Navigator
        screenLayout={({ children, navigation, route, options }) => (<WebFrame navigation={navigation} route={route} title={options.title ?? route.name}>{children}</WebFrame>)}
        screenOptions={{ headerShown: false, animation: 'none' }}
      >
        <Stack.Screen name="Dashboard" component={DashboardScreen} options={{ title: 'Home' }} />
        <Stack.Screen name="Features" component={FeaturesScreen} options={{ title: 'More' }} />
        {availableGroups(isBoss()).flatMap(group => group.items).map(item => (
          <Stack.Screen key={item.name} name={item.name} component={features[item.name]}
            options={{ title: item.title }} />
        ))}
        {isBoss() && <>
          <Stack.Screen name="NewInvoice" component={CollectionsScreen} options={{ title: 'Track invoice' }} />
          <Stack.Screen name="Receipt" component={CollectionsScreen} options={{ title: 'Record receipt' }} />
        </>}
        <Stack.Screen name="NewPlan" component={InventoryPlanningScreen} options={{ title: 'New plan' }} />
        <Stack.Screen name="EditSale" component={EditSaleScreen} options={{ title: 'Edit sale' }} />
        {isBoss() && <Stack.Screen name="EditPurchase" component={EditPurchaseScreen} options={{ title: 'Edit purchase' }} />}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
