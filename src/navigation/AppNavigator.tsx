import MobileDock, { mobileDockRoutes } from '../components/mobile-dock';
import StaffAccessScreen from '../screens/StaffAccessScreen';
import ImportInventoryScreen from '../screens/ImportInventoryScreen';
import React from 'react';
import { NavigationContainer, DefaultTheme, DarkTheme, useFocusEffect } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AccessibilityInfo, BackHandler, View, ActivityIndicator, Pressable, Platform } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { useAuthStore } from '../store/useAuthStore';
import { availableGroups, type FeatureName } from './features';
import FeaturesScreen from '../screens/FeaturesScreen';
import StockScreen from '../screens/StockScreen';
import SalesTrendScreen from '../screens/SalesTrendScreen';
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
import CasesScreen from '../screens/CasesScreen';
import AddCaseScreen from '../screens/AddCaseScreen';
import ManagePreformTypesScreen from '../screens/ManagePreformTypesScreen';
import ManageStorageScreen from '../screens/ManageStorageScreen';
import OperationsLogScreen from '../screens/OperationsLogScreen';
import InventoryPlanningScreen from '../screens/InventoryPlanningScreen';
import AccountantExportScreen from '../screens/AccountantExportScreen';
import CollectionsScreen from '../screens/CollectionsScreen';


function FeatureBackBoundary({ children, navigation, route }: any) {
  useFocusEffect(React.useCallback(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (route.name === 'Dashboard') return false;
      navigation.reset(route.name === 'Features' ? { index: 0, routes: [{ name: 'Dashboard' }] } : { index: 1, routes: [{ name: 'Dashboard' }, { name: 'Features' }] });
      return true;
    });
    return () => listener.remove();
  }, [navigation, route.name]));
  const dock = mobileDockRoutes.has(route.name);
  return <SafeAreaView edges={dock ? ['left', 'right'] : ['bottom', 'left', 'right']} style={{ flex: 1 }}><View style={{ flex: 1 }}>{children}</View>{dock && <MobileDock navigation={navigation} route={route} />}</SafeAreaView>;
}

const Stack = createNativeStackNavigator();
const features: Record<FeatureName, React.ComponentType<any>> = {
  Products: StockScreen, Materials: StockScreen, SalesTrend: SalesTrendScreen,
  InventoryPlanning: InventoryPlanningScreen, ProductionPlan: InventoryPlanningScreen,
  AddCase: AddCaseScreen, Cases: CasesScreen, StockAdjustment: StockAdjustmentScreen,
  AddSale: AddSaleScreen, SalesList: SalesListScreen, AddPurchase: AddPurchaseScreen,
  PurchaseList: PurchaseListScreen, Reports: ReportsScreen, Collections: CollectionsScreen,
  AccountantExport: AccountantExportScreen, Settings: SettingsScreen,
  ManagePreformTypes: ManagePreformTypesScreen, ManageStorage: ManageStorageScreen,
  OperationsLog: OperationsLogScreen, StaffAccess: StaffAccessScreen, ImportInventory: ImportInventoryScreen,
};

export default function AppNavigator() {
  const { colors, isDark } = useTheme();
  const { isAuthenticated, isBoss } = useAuthStore();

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
      <NavigationContainer theme={navTheme} key="auth">
        <Stack.Navigator screenOptions={{ headerShown: false, animation: reduceMotion ? 'none' : 'fade' }}>
          <Stack.Screen name="SignIn" component={LoginScreen} options={{ title: 'KB Beverages' }} />
          <Stack.Screen name="Register" component={LoginScreen} options={{ title: 'New staff account' }} />
        </Stack.Navigator>
      </NavigationContainer>
    );
  }

  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator
        screenLayout={({ children, navigation, route }) => (
          <FeatureBackBoundary navigation={navigation} route={route}>{children}</FeatureBackBoundary>
        )}
        screenOptions={({ navigation, route }) => ({
          animation: reduceMotion ? 'none' : Platform.OS === 'ios' ? 'default' : 'fade_from_bottom',
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerTitleStyle: { fontFamily: 'Manrope_700Bold', fontSize: 17 },
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
          gestureEnabled: false,
          headerLeft: route.name === 'Dashboard' ? undefined : () => (
            <Pressable accessibilityLabel={route.name === 'Features' ? 'Back to overview' : 'Back to all features'} accessibilityRole="button"
              style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
              onPress={() => navigation.reset(route.name === 'Features' ? { index: 0, routes: [{ name: 'Dashboard' }] } : { index: 1, routes: [{ name: 'Dashboard' }, { name: 'Features' }] })}>
              <MaterialCommunityIcons name="arrow-left" size={23} color={colors.text} />
            </Pressable>
          ),
          headerRight: () => (
            <Pressable accessibilityLabel="Open settings" accessibilityRole="button"
              style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }} onPress={() => navigation.navigate('Settings')}>
              <MaterialCommunityIcons name="account-circle-outline" size={23} color={colors.text} />
            </Pressable>
          ),
        })}
      >
        <Stack.Screen name="Dashboard" component={DashboardScreen} options={{ headerShown: false }} />
        <Stack.Screen name="Features" component={FeaturesScreen} options={{ title: 'All features' }} />
        {availableGroups(isBoss()).flatMap(group => group.items).map(item => (
          <Stack.Screen key={item.name} name={item.name} component={features[item.name]}
            options={{ title: item.title }} />
        ))}
        {isBoss() && <>
          <Stack.Screen name="NewInvoice" component={CollectionsScreen} options={{ title: 'Track invoice' }} />
          <Stack.Screen name="Receipt" component={CollectionsScreen} options={{ title: 'Record receipt' }} />
        </>}
        <Stack.Screen name="EditSale" component={EditSaleScreen} options={{ title: 'Edit sale' }} />
        {isBoss() && <Stack.Screen name="EditPurchase" component={EditPurchaseScreen} options={{ title: 'Edit purchase' }} />}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
