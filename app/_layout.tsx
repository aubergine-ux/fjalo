import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { initI18n } from '@/i18n';
import { syncReminder } from '@/platform/notifications';
import { useAppState } from '@/state/hooks';
import { store } from '@/state/store';
import { createDriver } from '@/storage/driver';
import { MemoryStorage } from '@/storage/memory';
import { useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});
initI18n('system');

export default function RootLayout() {
  const theme = useTheme();
  const ready = useAppState((s) => s.ready);
  const locale = useAppState((s) => s.settings.locale);

  useEffect(() => {
    store
      .init(createDriver())
      // If the database cannot be opened, keep the app usable for this session.
      .catch(() => store.init(new MemoryStorage()))
      .then(() => syncReminder())
      .finally(() => SplashScreen.hideAsync().catch(() => {}));
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') store.refreshDay();
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (ready) initI18n(locale);
  }, [ready, locale]);

  const base = theme.dark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, background: theme.bg, card: theme.surface, text: theme.text, border: theme.border, primary: theme.primary },
  };

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: theme.bg }}>
      <SafeAreaProvider>
        <ThemeProvider value={navTheme}>
          <StatusBar style={theme.dark ? 'light' : 'dark'} />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg } }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
            <Stack.Screen name="session" options={{ animation: 'slide_from_bottom', gestureEnabled: false }} />
            <Stack.Screen name="complete" options={{ animation: 'fade', gestureEnabled: false }} />
            <Stack.Screen name="skill/[id]" options={{ presentation: 'transparentModal', animation: 'fade' }} />
            <Stack.Screen name="tip/[id]" options={{ presentation: 'modal' }} />
          </Stack>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
