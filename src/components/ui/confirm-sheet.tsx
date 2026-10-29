import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './app-text';
import { Button } from './button';

export interface ConfirmSheetProps {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel: string;
  /** confirm button style; destructive actions use danger */
  tone?: 'danger' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}

/** Bottom sheet asking to confirm an action (archive, delete). */
export function ConfirmSheet({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel,
  tone = 'danger',
  onConfirm,
  onCancel,
}: ConfirmSheetProps) {
  const { colors, radius, spacing } = useTheme();

  if (!visible) {
    return null;
  }

  return (
    <Modal transparent animationType="slide" visible onRequestClose={onCancel}>
      <Pressable accessibilityLabel={cancelLabel} style={styles.backdrop} onPress={onCancel} />
      <View
        style={[
          styles.sheet,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderTopLeftRadius: radius.lg,
            borderTopRightRadius: radius.lg,
            padding: spacing.lg,
            paddingTop: spacing.md,
            paddingBottom: spacing.xl,
          },
        ]}>
        <View style={[styles.grip, { backgroundColor: colors.border, marginBottom: spacing.md }]} />
        <AppText variant="title" style={{ marginBottom: spacing.sm }}>
          {title}
        </AppText>
        {message && (
          <AppText color="textMuted" style={{ marginBottom: spacing.lg }}>
            {message}
          </AppText>
        )}
        <View style={[styles.actions, { gap: spacing.md }]}>
          <View style={styles.action}>
            <Button label={cancelLabel} variant="secondary" onPress={onCancel} block />
          </View>
          <View style={styles.action}>
            <Button label={confirmLabel} variant={tone} onPress={onConfirm} block />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  sheet: {
    borderWidth: StyleSheet.hairlineWidth,
  },
  grip: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
  },
  actions: {
    flexDirection: 'row',
  },
  action: {
    flex: 1,
  },
});
