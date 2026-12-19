import MobileDock from '../components/mobile-dock';
import { isDestination } from './destinations';
import StaffAccessScreen from '../screens/StaffAccessScreen';
import ImportInventoryScreen from '../screens/ImportInventoryScreen';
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


function FeatureBackBoundary({ children, navigation, route }: any) {
  const dock = isDestination(route.name);
  return <SafeAreaView edges={dock ? ['left', 'right'] : ['bottom', 'left', 'right']} style={{ flex: 1 }}><View style={{ flex: 1 }}>{children}</View>{dock && <MobileDock navigation={navigation} route={route} />}</SafeAreaView>;
}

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
          gestureEnabled: true,
          headerLeft: route.name === 'Dashboard' ? undefined : () => (
            <Pressable accessibilityLabel={'Back'} accessibilityRole="button"
              style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
              onPress={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Dashboard')}>
              <MaterialCommunityIcons name="arrow-left" size={23} color={colors.text} />
            </Pressable>
          ),
          headerRight: route.name !== 'Dashboard' ? undefined : () => (
            <Pressable accessibilityLabel="Open settings" accessibilityRole="button"
              style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }} onPress={() => navigation.navigate('Settings')}>
              <MaterialCommunityIcons name="cog-outline" size={23} color={colors.text} />
            </Pressable>
          ),
        })}
      >
        <Stack.Screen name="Dashboard" component={DashboardScreen} options={{ title: 'KB Beverages' }} />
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
