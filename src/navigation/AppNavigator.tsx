import React from 'react';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';

// Screens
import DashboardScreen from '../screens/dashboard/DashboardScreen';
import PurchaseListScreen from '../screens/purchases/PurchaseListScreen';
import AddPurchaseScreen from '../screens/purchases/AddPurchaseScreen';
import EditPurchaseScreen from '../screens/purchases/EditPurchaseScreen';
import SalesListScreen from '../screens/sales/SalesListScreen';
import AddSaleScreen from '../screens/sales/AddSaleScreen';
import EditSaleScreen from '../screens/sales/EditSaleScreen';
import StockAdjustmentScreen from '../screens/adjustments/StockAdjustmentScreen';
import ReportsScreen from '../screens/reports/ReportsScreen';
import SettingsScreen from '../screens/settings/SettingsScreen';
import ManagePreformTypesScreen from '../screens/settings/ManagePreformTypesScreen';
import ManageStorageScreen from '../screens/settings/ManageStorageScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function DashboardStack() {
  const { colors } = useTheme();
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '700' },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="DashboardHome" component={DashboardScreen} options={{ title: 'Dashboard', headerShown: false }} />
      <Stack.Screen name="AddPurchase" component={AddPurchaseScreen} options={{ title: 'Add Purchase', presentation: 'modal', headerShown: false }} />
      <Stack.Screen name="AddSale" component={AddSaleScreen} options={{ title: 'Add Sale', presentation: 'modal', headerShown: false }} />
      <Stack.Screen name="StockAdjustment" component={StockAdjustmentScreen} options={{ title: 'Stock Adjustment', presentation: 'modal' }} />
    </Stack.Navigator>
  );
}

function PurchasesStack() {
  const { colors } = useTheme();
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '700' },
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen name="PurchaseList" component={PurchaseListScreen} options={{ title: 'Purchases' }} />
      <Stack.Screen name="AddPurchase" component={AddPurchaseScreen} options={{ title: 'Add Purchase', presentation: 'modal', headerShown: false }} />
      <Stack.Screen name="EditPurchase" component={EditPurchaseScreen} options={{ title: 'Edit Purchase' }} />
    </Stack.Navigator>
  );
}

function SalesStack() {
  const { colors } = useTheme();
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '700' },
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen name="SalesList" component={SalesListScreen} options={{ title: 'Sales' }} />
      <Stack.Screen name="AddSale" component={AddSaleScreen} options={{ title: 'Add Sale', presentation: 'modal', headerShown: false }} />
      <Stack.Screen name="EditSale" component={EditSaleScreen} options={{ title: 'Edit Sale' }} />
    </Stack.Navigator>
  );
}

function ReportsStack() {
  const { colors } = useTheme();
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '700' },
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen name="ReportsHome" component={ReportsScreen} options={{ title: 'Reports', headerShown: false }} />
    </Stack.Navigator>
  );
}

function SettingsStack() {
  const { colors } = useTheme();
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '700' },
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen name="SettingsHome" component={SettingsScreen} options={{ title: 'Settings' }} />
      <Stack.Screen name="ManagePreformTypes" component={ManagePreformTypesScreen} options={{ title: 'Preform Types' }} />
      <Stack.Screen name="ManageStorage" component={ManageStorageScreen} options={{ title: 'Manage Storage' }} />
    </Stack.Navigator>
  );
}

export default function AppNavigator() {
  const { colors, isDark } = useTheme();

  const navTheme = isDark
    ? {
        ...DarkTheme,
        colors: { ...DarkTheme.colors, background: colors.background, card: colors.tabBar, text: colors.text, border: colors.tabBarBorder, primary: colors.primary },
      }
    : {
        ...DefaultTheme,
        colors: { ...DefaultTheme.colors, background: colors.background, card: colors.tabBar, text: colors.text, border: colors.tabBarBorder, primary: colors.primary },
      };

  return (
    <NavigationContainer theme={navTheme}>
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textTertiary,
          tabBarStyle: {
            backgroundColor: colors.tabBar,
            borderTopColor: colors.tabBarBorder,
            borderTopWidth: 1,
            height: 64,
            paddingTop: 6,
            paddingBottom: 8,
          },
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: '700',
            letterSpacing: 0.3,
          },
        }}
      >
        <Tab.Screen
          name="Dashboard"
          component={DashboardStack}
          options={{
            tabBarIcon: ({ color, size }) => (
              <MaterialCommunityIcons name="view-dashboard" size={size} color={color} />
            ),
          }}
        />
        <Tab.Screen
          name="Purchases"
          component={PurchasesStack}
          options={{
            tabBarIcon: ({ color, size }) => (
              <MaterialCommunityIcons name="package-down" size={size} color={color} />
            ),
          }}
        />
        <Tab.Screen
          name="Sales"
          component={SalesStack}
          options={{
            tabBarIcon: ({ color, size }) => (
              <MaterialCommunityIcons name="package-up" size={size} color={color} />
            ),
          }}
        />
        <Tab.Screen
          name="Reports"
          component={ReportsStack}
          options={{
            tabBarIcon: ({ color, size }) => (
              <MaterialCommunityIcons name="file-chart" size={size} color={color} />
            ),
          }}
        />
        <Tab.Screen
          name="Settings"
          component={SettingsStack}
          options={{
            tabBarIcon: ({ color, size }) => (
              <MaterialCommunityIcons name="cog" size={size} color={color} />
            ),
          }}
        />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
