import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import migrations from '../../drizzle/migrations';
import { db } from '@/db/client';
import '@/i18n';
import { SettingsProvider } from '@/providers/settings-provider';
import { ensureSettings } from '@/services/settings-service';
import { useTheme } from '@/theme';

export default function RootLayout() {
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

  return (
    <ThemeProvider
      value={{
        ...base,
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
      <Stack />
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
