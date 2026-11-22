import React from 'react';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { View, ActivityIndicator, Platform, TouchableOpacity, Easing } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { useAuthStore } from '../store/useAuthStore';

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

import SwipeTabWrapper from '../components/SwipeTabWrapper';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();
const RootStack = createNativeStackNavigator();

function DashboardScreenWithSwipe(props: any) {
  return (
    <SwipeTabWrapper currentTab="Dashboard" navigation={props.navigation}>
      <DashboardScreen {...props} />
    </SwipeTabWrapper>
  );
}

function PurchasesScreenWithSwipe(props: any) {
  return (
    <SwipeTabWrapper currentTab="Purchases" navigation={props.navigation}>
      <PurchaseListScreen {...props} />
    </SwipeTabWrapper>
  );
}

function SalesScreenWithSwipe(props: any) {
  return (
    <SwipeTabWrapper currentTab="Sales" navigation={props.navigation}>
      <SalesListScreen {...props} />
    </SwipeTabWrapper>
  );
}

function ReportsScreenWithSwipe(props: any) {
  return (
    <SwipeTabWrapper currentTab="Reports" navigation={props.navigation}>
      <ReportsScreen {...props} />
    </SwipeTabWrapper>
  );
}

function DashboardStack() {
  const { colors } = useTheme();
  const { isBoss } = useAuthStore();
  const allowPurchase = isBoss();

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
      <Stack.Screen name="DashboardHome" component={DashboardScreenWithSwipe} options={{ title: 'Dashboard', headerShown: false }} />
      {allowPurchase && (
        <Stack.Screen name="AddPurchase" component={AddPurchaseScreen} options={{ title: 'Add Purchase', presentation: 'modal', headerShown: false }} />
      )}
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
      <Stack.Screen name="PurchaseList" component={PurchasesScreenWithSwipe} options={{ title: 'Purchases' }} />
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
      <Stack.Screen name="SalesList" component={SalesScreenWithSwipe} options={{ title: 'Sales' }} />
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
      <Stack.Screen name="ReportsHome" component={ReportsScreenWithSwipe} options={{ title: 'Reports', headerShown: false }} />
    </Stack.Navigator>
  );
}

function CasesScreenWithSwipe(props: any) {
  return (
    <SwipeTabWrapper currentTab="Cases" navigation={props.navigation}>
      <CasesScreen {...props} />
    </SwipeTabWrapper>
  );
}

function CasesStack() {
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
      <Stack.Screen
        name="CasesHome"
        component={CasesScreenWithSwipe}
        options={{ title: 'Cases', headerShown: false }}
      />
      <Stack.Screen
        name="AddCase"
        component={AddCaseScreen}
        options={{ title: 'Convert Cases', presentation: 'modal', headerShown: false }}
      />
    </Stack.Navigator>
  );
}

function SettingsStack() {
  const { colors } = useTheme();
  const { isBoss } = useAuthStore();
  const bossRole = isBoss();

  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '700' },
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen
        name="SettingsHome"
        component={SettingsScreen}
        options={({ navigation }) => ({
          title: 'Settings',
          headerLeft: () => (
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={{ marginRight: 16, padding: 4 }}
            >
              <MaterialCommunityIcons name="arrow-left" size={24} color={colors.text} />
            </TouchableOpacity>
          ),
        })}
      />
      {bossRole && (
        <>
          <Stack.Screen name="ManagePreformTypes" component={ManagePreformTypesScreen} options={{ title: 'Preform Types' }} />
          <Stack.Screen name="ManageStorage" component={ManageStorageScreen} options={{ title: 'Manage Storage' }} />
        </>
      )}
    </Stack.Navigator>
  );
}

function MainTabs() {
  const { colors } = useTheme();
  const { isBoss } = useAuthStore();
  const insets = useSafeAreaInsets();
  const showPurchasesTab = isBoss();
  const bottomMargin = Platform.OS === 'android' ? 14 : Math.max(insets.bottom, 12);
  const tabBarHeight = 64;

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        animation: 'shift',
        transitionSpec: {
          animation: 'timing',
          config: {
            duration: 240,
            easing: Easing.out(Easing.cubic),
          },
        },
        sceneStyleInterpolator: ({ current }) => ({
          sceneStyle: {
            opacity: current.progress.interpolate({
              inputRange: [-1, -0.6, 0, 0.6, 1],
              outputRange: [0, 0.45, 1, 0.45, 0],
            }),
            transform: [
              {
                translateX: current.progress.interpolate({
                  inputRange: [-1, 0, 1],
                  outputRange: [-90, 0, 90],
                }),
              },
            ],
          },
        }),
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textTertiary,
        tabBarStyle: {
          position: 'absolute',
          bottom: bottomMargin,
          left: 18,
          right: 18,
          height: tabBarHeight,
          borderRadius: 32,
          backgroundColor: colors.tabBar,
          borderWidth: 1,
          borderColor: colors.border,
          paddingTop: 8,
          paddingBottom: 8,
          shadowColor: '#1F2922',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.12,
          shadowRadius: 16,
          elevation: 10,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '700',
          letterSpacing: 0.2,
          marginBottom: 2,
        },
        tabBarIconStyle: {
          marginTop: 0,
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
      {showPurchasesTab && (
        <Tab.Screen
          name="Purchases"
          component={PurchasesStack}
          options={{
            tabBarIcon: ({ color, size }) => (
              <MaterialCommunityIcons name="package-down" size={size} color={color} />
            ),
          }}
        />
      )}
      <Tab.Screen
        name="Cases"
        component={CasesStack}
        options={{
          tabBarLabel: 'Convert',
          tabBarIcon: ({ color, size, focused }) => (
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: focused ? colors.primary : colors.primaryLight,
                justifyContent: 'center',
                alignItems: 'center',
                marginTop: -14,
                shadowColor: colors.primaryDark,
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.25,
                shadowRadius: 6,
                elevation: 6,
                borderWidth: 3,
                borderColor: colors.tabBar,
              }}
            >
              <MaterialCommunityIcons name="plus" size={24} color="#FFFFFF" />
            </View>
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
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const { colors, isDark } = useTheme();
  const { isAuthenticated, isLoading, restoreSession } = useAuthStore();

  React.useEffect(() => {
    restoreSession();
  }, []);

  const navTheme = isDark
    ? {
        ...DarkTheme,
        colors: { ...DarkTheme.colors, background: colors.background, card: colors.tabBar, text: colors.text, border: colors.tabBarBorder, primary: colors.primary },
      }
    : {
        ...DefaultTheme,
        colors: { ...DefaultTheme.colors, background: colors.background, card: colors.tabBar, text: colors.text, border: colors.tabBarBorder, primary: colors.primary },
      };

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!isAuthenticated) {
    return <LoginScreen />;
  }

  return (
    <NavigationContainer theme={navTheme}>
      <RootStack.Navigator screenOptions={{ headerShown: false }}>
        <RootStack.Screen name="MainTabs" component={MainTabs} />
        <RootStack.Screen
          name="Settings"
          component={SettingsStack}
          options={{ presentation: 'card', headerShown: false }}
        />
      </RootStack.Navigator>
    </NavigationContainer>
  );
}
