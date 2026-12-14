// Root of the app: sign-in state, theme, and the screens that open on top of the tabs.
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { Colors } from '@/constants/theme';
import { AuthProvider, useAuth } from '@/lib/auth';
import { registerForPushNotifications } from '@/lib/notifications';

SplashScreen.preventAutoHideAsync();

function AppStack() {
  const { loading, session } = useAuth();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = Colors[scheme];

  useEffect(() => {
    if (!loading) SplashScreen.hideAsync();
  }, [loading]);

  // Once someone signs in, save their push token for appointment reminders.
  useEffect(() => {
    if (session?.user.id) registerForPushNotifications(session.user.id);
  }, [session?.user.id]);

  if (loading) return null;

  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.accent,
        headerStyle: { backgroundColor: colors.background },
        headerTitleStyle: { color: colors.text },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
      }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="sign-in" options={{ presentation: 'modal', title: 'Welcome to Vela' }} />
      <Stack.Screen name="service/[id]" options={{ title: '' }} />
      <Stack.Screen name="provider/[id]" options={{ title: '' }} />
      <Stack.Screen name="book/[providerId]" options={{ title: 'Book' }} />
      <Stack.Screen name="provider-hours" options={{ title: 'My hours' }} />
      <Stack.Screen name="provider-services" options={{ title: 'My services' }} />
    </Stack>
  );
}

export default function RootLayout() {
  const scheme = useColorScheme();
  return (
    <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AuthProvider>
        <AppStack />
      </AuthProvider>
    </ThemeProvider>
  );
}
