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
import { db, openDatabase } from '@/db/client';
import '@/i18n';
import { SettingsProvider } from '@/providers/settings-provider';
import { ensureSettings } from '@/services/settings-service';
import { fonts, useTheme } from '@/theme';

// Opening a screen directly (web reload, deep link) puts the tabs underneath it,
// so the header always has a way back.
export const unstable_settings = {
  anchor: '(tabs)',
};

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Manrope_400Regular,
    Manrope_600SemiBold,
    Manrope_700Bold,
  });
  const [dbOpen, setDbOpen] = useState(false);
  const [openError, setOpenError] = useState<Error>();

  useEffect(() => {
    openDatabase().then(() => setDbOpen(true), setOpenError);
  }, []);

  // A font error is not fatal: text falls back to the system font.
  const fontsReady = fontsLoaded || fontError !== null;

  if (openError) {
    return <DatabaseError message={openError.message} />;
  }
  if (!dbOpen || !fontsReady) {
    return null; // splash screen stays visible
  }
  return <MigratedApp />;
}

/** Rendered only after openDatabase(), because useMigrations needs the db. */
function MigratedApp() {
  const { success, error: migrationError } = useMigrations(db, migrations);
  const [ready, setReady] = useState(false);
  const [setupError, setSetupError] = useState<Error>();

  useEffect(() => {
    if (success) {
      ensureSettings().then(() => setReady(true), setSetupError);
    }
  }, [success]);

  const error = migrationError ?? setupError;
  if (error) {
    return <DatabaseError message={error.message} />;
  }
  if (!ready) {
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

  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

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
        {/* title is what "back" announces from screens opened over the tabs */}
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Dolcio' }} />
      </Stack>
    </ThemeProvider>
  );
}

function DatabaseError({ message }: { message: string }) {
  const { t } = useTranslation();

  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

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
