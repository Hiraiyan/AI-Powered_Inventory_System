import { useEffect, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { DarkTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';
import '../global.css';

import { initDb } from '../database/db';
import { ToastProvider } from '../components/ToastProvider';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  const [dbInitialized, setDbInitialized] = useState(false);

  useEffect(() => {
    initDb().then(() => setDbInitialized(true)).catch(console.error);
  }, []);

  if (!dbInitialized) {
    return (
      <View className="flex-1 bg-background-base items-center justify-center">
        <ActivityIndicator size="large" color="#5E6AD2" />
      </View>
    );
  }

  return (
    <ThemeProvider value={DarkTheme}>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
      </Stack>
      <ToastProvider />
      <StatusBar style="light" />
    </ThemeProvider>
  );
}
