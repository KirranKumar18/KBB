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


const Stack = createNativeStackNavigator();
const features: Record<FeatureName, React.ComponentType<any>> = {
  Products: StockScreen, Materials: StockScreen, SalesTrend: SalesTrendScreen,
  InventoryPlanning: InventoryPlanningScreen, ProductionPlan: InventoryPlanningScreen,
  AddCase: AddCaseScreen, Cases: CasesScreen, StockAdjustment: StockAdjustmentScreen,
  AddSale: AddSaleScreen, SalesList: SalesListScreen, AddPurchase: AddPurchaseScreen,
  PurchaseList: PurchaseListScreen, Reports: ReportsScreen, Collections: CollectionsScreen,
  AccountantExport: AccountantExportScreen, Settings: SettingsScreen,
  ManagePreformTypes: ManagePreformTypesScreen, ManageStorage: ManageStorageScreen,
  OperationsLog: OperationsLogScreen,
};

export default function AppNavigator() {
  const { colors, isDark } = useTheme();
  const { isAuthenticated, restoreSession, isBoss } = useAuthStore();
  const [restoring, setRestoring] = React.useState(true);

  React.useEffect(() => {
    restoreSession().finally(() => setRestoring(false));
  }, [restoreSession]);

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

  if (restoring) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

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
        screenLayout={({ children }) => (
          <SafeAreaView edges={['bottom', 'left', 'right']} style={{ flex: 1 }}>{children}</SafeAreaView>
        )}
        screenOptions={({ navigation, route }) => ({
          animation: reduceMotion ? 'none' : Platform.OS === 'ios' ? 'default' : 'fade_from_bottom',
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
          headerTitleStyle: { fontFamily: 'Manrope_700Bold', fontSize: 18 },
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
          headerRight: route.name === 'Features' ? undefined : () => (
            <Pressable accessibilityLabel="Back to overview" accessibilityRole="button"
              style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }} onPress={() => navigation.popToTop()}>
              <MaterialCommunityIcons name="home-outline" size={22} color={colors.text} />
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
