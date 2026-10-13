import React from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';
import { runMigrations } from './src/database/migrations';
import { useAuthStore } from './src/store/useAuthStore';
import { useAppStore } from './src/store/useAppStore';
import { syncWithCloud, startRealtimeSync } from './src/services/syncService';
import AppNavigator from './src/navigation/AppNavigator';

function AppContent() {
  const { colors, isDark } = useTheme();
  const db = useSQLiteContext();
  const { isAuthenticated } = useAuthStore();
  const { setDb } = useAppStore();

  React.useEffect(() => {
    setDb(db);
  }, [db, setDb]);

  React.useEffect(() => {
    if (isAuthenticated) {
      // Initial sync on sign-in
      syncWithCloud(db);

      // Subscribe to real-time changes
      const unsubscribe = startRealtimeSync(db);
      return () => unsubscribe();
    }
  }, [isAuthenticated, db]);

  return (
    <>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={colors.background}
      />
      <AppNavigator />
    </>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <SQLiteProvider databaseName="preformtracker.db" onInit={runMigrations}>
          <AppContent />
        </SQLiteProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
