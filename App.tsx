import React from 'react';
import { useFonts } from 'expo-font';
import { Manrope_700Bold } from '@expo-google-fonts/manrope/700Bold';
import { Manrope_800ExtraBold } from '@expo-google-fonts/manrope/800ExtraBold';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';
import { runMigrations } from './src/database/migrations';
import { useAuthStore } from './src/store/useAuthStore';
import { useAppStore } from './src/store/useAppStore';
import { startRealtimeSync } from './src/services/syncService';
import { sharedCacheName } from './src/services/supabase';
import InventoryConnection from './src/components/InventoryConnection';
import AppNavigator from './src/navigation/AppNavigator';
import { AppAlertProvider } from './src/components/AppAlert';

function AppContent() {
  const { isDark } = useTheme();
  const db = useSQLiteContext();
  const { isAuthenticated } = useAuthStore();
  const { setDb } = useAppStore();

  React.useEffect(() => {
    setDb(db);
  }, [db, setDb]);

  React.useEffect(() => {
    if (isAuthenticated) {
      // Subscribe to real-time changes
      const unsubscribe = startRealtimeSync(db);
      return () => unsubscribe();
    }
  }, [isAuthenticated, db]);

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <InventoryConnection><AppNavigator /></InventoryConnection>
    </>
  );
}

export default function App() {
  const [ready, error] = useFonts({ Manrope_700Bold, Manrope_800ExtraBold });
  const [authReady, setAuthReady] = React.useState(false);
  const user = useAuthStore(state => state.user);
  React.useEffect(() => { void useAuthStore.getState().restoreSession().finally(() => setAuthReady(true)); }, []);
  if ((!ready && !error) || !authReady) return null;
  const databaseName = user && !user.id.startsWith('demo-') ? sharedCacheName : 'preformtracker.db';
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <SQLiteProvider key={databaseName} databaseName={databaseName} onInit={runMigrations}>
          <AppAlertProvider>
            <AppContent />
          </AppAlertProvider>
        </SQLiteProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
