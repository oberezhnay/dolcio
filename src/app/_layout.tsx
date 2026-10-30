import {
  Manrope_400Regular,
  Manrope_600SemiBold,
  Manrope_700Bold,
  useFonts,
} from '@expo-google-fonts/manrope';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import migrations from '../../drizzle/migrations';
import { db } from '@/db/client';
import '@/i18n';
import { SettingsProvider } from '@/providers/settings-provider';
import { ensureSettings } from '@/services/settings-service';
import { fonts, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { success, error: migrationError } = useMigrations(db, migrations);
  const [fontsLoaded, fontError] = useFonts({
    Manrope_400Regular,
    Manrope_600SemiBold,
    Manrope_700Bold,
  });
  const [ready, setReady] = useState(false);
  const [setupError, setSetupError] = useState<Error>();

  useEffect(() => {
    if (success) {
      ensureSettings().then(() => setReady(true), setSetupError);
    }
  }, [success]);

  // A font error is not fatal: text falls back to the system font.
  const loaded = ready && (fontsLoaded || fontError !== null);
  const error = migrationError ?? setupError;

  useEffect(() => {
    if (loaded || error) {
      SplashScreen.hideAsync();
    }
  }, [loaded, error]);

  if (error) {
    return <DatabaseError message={error.message} />;
  }
  if (!loaded) {
    return null;
  }

  return (
    <SettingsProvider>
      <ThemedStack />
    </SettingsProvider>
  );
}

function ThemedStack() {
  const { scheme, colors } = useTheme();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;

  return (
    <ThemeProvider
      value={{
        ...base,
        fonts: {
          regular: { fontFamily: fonts.regular, fontWeight: 'normal' },
          medium: { fontFamily: fonts.semiBold, fontWeight: 'normal' },
          bold: { fontFamily: fonts.bold, fontWeight: 'normal' },
          heavy: { fontFamily: fonts.bold, fontWeight: 'normal' },
        },
        colors: {
          ...base.colors,
          primary: colors.primary,
          background: colors.background,
          card: colors.surface,
          text: colors.text,
          border: colors.border,
          notification: colors.danger,
        },
      }}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
    </ThemeProvider>
  );
}

function DatabaseError({ message }: { message: string }) {
  const { t } = useTranslation();

  return (
    <View style={styles.center}>
      <Text>{t('errors.databaseFailed', { message })}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
});
