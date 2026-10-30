import { useMemo, useState, type ReactNode } from 'react';
import { FlatList, Modal, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

import { AppText } from './app-text';
import { Card } from './card';
import { IconButton } from './icon-button';
import { ListItem } from './list-item';
import { TextField } from './text-field';

export interface PickerItem {
  id: string;
  name: string;
  subtitle?: string;
}

export interface PickerModalProps {
  visible: boolean;
  title: string;
  items: readonly PickerItem[];
  onPick: (id: string) => void;
  onClose: () => void;
  closeLabel: string;
  searchLabel: string;
  emptyText: string;
  /** shown above the search field, e.g. tabs */
  header?: ReactNode;
}

/** Full-screen list to choose one item, with search by name. */
export function PickerModal({
  visible,
  title,
  items,
  onPick,
  onClose,
  closeLabel,
  searchLabel,
  emptyText,
  header,
}: PickerModalProps) {
  const { colors, spacing } = useTheme();
  const [query, setQuery] = useState('');

  const shown = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return needle ? items.filter((item) => item.name.toLocaleLowerCase().includes(needle)) : items;
  }, [items, query]);

  if (!visible) {
    return null;
  }

  return (
    <Modal animationType="fade" visible onRequestClose={onClose}>
      <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { paddingHorizontal: spacing.lg, gap: spacing.sm }]}>
          <AppText variant="title" style={styles.title}>
            {title}
          </AppText>
          <IconButton icon="✕" label={closeLabel} onPress={onClose} />
        </View>
        <View style={[styles.body, { padding: spacing.lg, paddingTop: 0, gap: spacing.md }]}>
          {header}
          <TextField
            label={searchLabel}
            hideLabel
            placeholder={searchLabel}
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
          />
          {shown.length === 0 ? (
            <AppText color="textMuted" style={styles.empty}>
              {emptyText}
            </AppText>
          ) : (
            <Card flush style={styles.list}>
              <FlatList
                data={shown}
                keyExtractor={(item) => item.id}
                keyboardShouldPersistTaps="handled"
                renderItem={({ item, index }) => (
                  <ListItem
                    title={item.name}
                    subtitle={item.subtitle}
                    onPress={() => onPick(item.id)}
                    last={index === shown.length - 1}
                  />
                )}
              />
            </Card>
          )}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    flex: 1,
  },
  body: {
    flex: 1,
  },
  list: {
    flexShrink: 1,
  },
  empty: {
    textAlign: 'center',
  },
});
