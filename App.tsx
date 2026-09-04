import React from 'react';
import { StatusBar } from 'react-native';
import { SQLiteProvider } from 'expo-sqlite';
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';
import { runMigrations } from './src/database/migrations';
import AppNavigator from './src/navigation/AppNavigator';

function AppContent() {
  const { colors, isDark } = useTheme();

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
    <ThemeProvider>
      <SQLiteProvider databaseName="preformtracker.db" onInit={runMigrations}>
        <AppContent />
      </SQLiteProvider>
    </ThemeProvider>
  );
}
