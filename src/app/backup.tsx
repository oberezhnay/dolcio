import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { backupFileName, parseBackup } from '@/domain/backup';
import { pickBackupText, shareBackup } from '@/features/backup/backup-files';
import { BackupView } from '@/features/backup/backup-view';
import { backupSchemaVersion, createBackup, restoreBackup } from '@/services/backup-service';

export default function BackupScreen() {
  const { t } = useTranslation();

  return (
    <>
      <Stack.Screen options={{ title: t('backup.title') }} />
      <BackupView
        onExport={async () => {
          const backup = await createBackup();
          await shareBackup(JSON.stringify(backup), backupFileName(new Date()), t('backup.exportDialog'));
        }}
        onChoose={async () => {
          const text = await pickBackupText();
          return text === null ? null : parseBackup(text, backupSchemaVersion());
        }}
        onRestore={restoreBackup}
      />
    </>
  );
}
