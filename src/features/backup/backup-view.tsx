import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AppText, Button, Card, ConfirmSheet, Screen } from '@/components/ui';
import { BackupError, type BackupFile } from '@/domain/backup';
import { useFormat } from '@/i18n/use-format';
import { useTheme } from '@/theme';

export interface BackupViewProps {
  /** builds the file and hands it to the user (share sheet, download) */
  onExport: () => Promise<void>;
  /** lets the user pick a file and reads it; null when they back out; throws BackupError for a bad file */
  onChoose: () => Promise<BackupFile | null>;
  /** replaces all data with the file's */
  onRestore: (backup: BackupFile) => Promise<void>;
}

type Notice = { tone: 'success' | 'danger'; text: string };

/** Save all data to a file and restore it (design: More → Backup). */
export function BackupView({ onExport, onChoose, onRestore }: BackupViewProps) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const format = useFormat();
  const [busy, setBusy] = useState<'export' | 'choose' | 'restore' | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [chosen, setChosen] = useState<BackupFile | null>(null);

  const exportCopy = async () => {
    setNotice(null);
    setBusy('export');
    try {
      await onExport();
      setNotice({ tone: 'success', text: t('backup.exported') });
    } catch {
      setNotice({ tone: 'danger', text: t('backup.errors.exportFailed') });
    } finally {
      setBusy(null);
    }
  };

  const chooseFile = async () => {
    setNotice(null);
    setBusy('choose');
    try {
      setChosen(await onChoose());
    } catch (error) {
      setNotice({
        tone: 'danger',
        text: error instanceof BackupError ? t(`backup.errors.${error.code}`) : t('backup.errors.invalid'),
      });
    } finally {
      setBusy(null);
    }
  };

  const restore = async () => {
    const backup = chosen;
    setChosen(null);
    if (!backup) return;
    setBusy('restore');
    try {
      await onRestore(backup);
      setNotice({ tone: 'success', text: t('backup.restored') });
    } catch {
      setNotice({ tone: 'danger', text: t('backup.errors.restoreFailed') });
    } finally {
      setBusy(null);
    }
  };

  const summary = chosen
    ? [
        t('backup.ordersCount', { n: chosen.tables.orders.length }),
        t('backup.recipesCount', { n: chosen.tables.recipes.length }),
        t('backup.ingredientsCount', { n: chosen.tables.ingredients.length }),
      ].join(' · ')
    : '';

  return (
    <Screen scroll>
      <Card style={{ gap: spacing.md }}>
        <AppText variant="bodyStrong">{t('backup.exportTitle')}</AppText>
        <AppText color="textMuted">{t('backup.exportText')}</AppText>
        <Button label={t('backup.exportAction')} onPress={exportCopy} loading={busy === 'export'} disabled={busy !== null} block />
      </Card>

      <Card style={{ gap: spacing.md }}>
        <AppText variant="bodyStrong">{t('backup.restoreTitle')}</AppText>
        <AppText color="textMuted">{t('backup.restoreText')}</AppText>
        <Button
          label={t('backup.restoreAction')}
          variant="secondary"
          onPress={chooseFile}
          loading={busy === 'choose' || busy === 'restore'}
          disabled={busy !== null}
          block
        />
      </Card>

      {notice && (
        <AppText color={notice.tone} accessibilityRole="alert">
          {notice.text}
        </AppText>
      )}

      <ConfirmSheet
        visible={chosen !== null}
        title={t('backup.confirmTitle')}
        message={chosen ? t('backup.confirmMessage', { date: format.date(new Date(chosen.exportedAt)), summary }) : undefined}
        confirmLabel={t('backup.confirmAction')}
        cancelLabel={t('common.cancel')}
        onConfirm={restore}
        onCancel={() => setChosen(null)}
      />
    </Screen>
  );
}
