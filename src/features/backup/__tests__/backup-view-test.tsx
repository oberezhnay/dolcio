import { fireEvent, screen } from '@testing-library/react-native';

import { BACKUP_TABLES, BackupError, buildBackup, type BackupFile } from '@/domain/backup';
import { renderWithSettings } from '@/test/render';

import { BackupView } from '../backup-view';

function backup(): BackupFile {
  const tables = Object.fromEntries(BACKUP_TABLES.map((name) => [name, []])) as unknown as BackupFile['tables'];
  tables.orders = [{ id: 'o1' }, { id: 'o2' }, { id: 'o3' }];
  tables.recipes = [{ id: 'r1' }, { id: 'r2' }];
  tables.ingredients = [{ id: 'i1' }];
  return buildBackup(tables, 7, new Date(2026, 9, 31, 12, 0));
}

function renderView(props: Partial<React.ComponentProps<typeof BackupView>> = {}) {
  const handlers = {
    onExport: jest.fn().mockResolvedValue(undefined),
    onChoose: jest.fn().mockResolvedValue(backup()),
    onRestore: jest.fn().mockResolvedValue(undefined),
    ...props,
  };
  return { handlers, rendered: renderWithSettings(<BackupView {...handlers} />) };
}

async function choose() {
  await fireEvent.press(screen.getByRole('button', { name: 'Вибрати файл' }));
}

describe('<BackupView />', () => {
  describe('saving a copy', () => {
    test('saves and says the copy is ready', async () => {
      const { handlers, rendered } = renderView();
      await rendered;

      await fireEvent.press(screen.getByRole('button', { name: 'Зберегти копію' }));

      expect(handlers.onExport).toHaveBeenCalledTimes(1);
      expect(await screen.findByText('Копія готова')).toBeOnTheScreen();
    });

    test('says so when saving fails', async () => {
      const { rendered } = renderView({ onExport: jest.fn().mockRejectedValue(new Error('disk full')) });
      await rendered;

      await fireEvent.press(screen.getByRole('button', { name: 'Зберегти копію' }));

      expect(await screen.findByText('Не вдалося зберегти копію')).toBeOnTheScreen();
    });
  });

  describe('restoring', () => {
    test('shows what is in the file and asks before replacing anything', async () => {
      const { handlers, rendered } = renderView();
      await rendered;

      await choose();

      expect(await screen.findByText('Замінити всі дані?')).toBeOnTheScreen();
      expect(screen.getByText(/Замовлень: 3 · Рецептів: 2 · Інгредієнтів: 1/)).toBeOnTheScreen();
      expect(screen.getByText(/31 жовтня/)).toBeOnTheScreen();
      expect(handlers.onRestore).not.toHaveBeenCalled();
    });

    test('replaces the data after confirmation', async () => {
      const { handlers, rendered } = renderView();
      await rendered;

      await choose();
      await fireEvent.press(await screen.findByRole('button', { name: 'Замінити' }));

      expect(handlers.onRestore).toHaveBeenCalledWith(backup());
      expect(await screen.findByText('Дані відновлено')).toBeOnTheScreen();
      expect(screen.queryByText('Замінити всі дані?')).toBeNull();
    });

    test('changes nothing when the confirmation is cancelled', async () => {
      const { handlers, rendered } = renderView();
      await rendered;

      await choose();
      await fireEvent.press(await screen.findByRole('button', { name: 'Скасувати' }));

      expect(handlers.onRestore).not.toHaveBeenCalled();
      expect(screen.queryByText('Замінити всі дані?')).toBeNull();
    });

    test('does nothing when no file was chosen', async () => {
      const { handlers, rendered } = renderView({ onChoose: jest.fn().mockResolvedValue(null) });
      await rendered;

      await choose();

      expect(screen.queryByText('Замінити всі дані?')).toBeNull();
      expect(handlers.onRestore).not.toHaveBeenCalled();
    });

    test.each([
      ['invalid', 'Це не резервна копія Dolcio'],
      ['newer', 'Копію створено в новішій версії застосунку. Оновіть застосунок і спробуйте ще раз.'],
    ] as const)('explains a %s file', async (code, message) => {
      const { rendered } = renderView({ onChoose: jest.fn().mockRejectedValue(new BackupError(code)) });
      await rendered;

      await choose();

      expect(await screen.findByText(message)).toBeOnTheScreen();
      expect(screen.queryByText('Замінити всі дані?')).toBeNull();
    });

    test('says nothing was changed when restoring fails', async () => {
      const { rendered } = renderView({ onRestore: jest.fn().mockRejectedValue(new Error('constraint')) });
      await rendered;

      await choose();
      await fireEvent.press(await screen.findByRole('button', { name: 'Замінити' }));

      expect(await screen.findByText('Не вдалося відновити. Нічого не змінено.')).toBeOnTheScreen();
    });
  });
});
