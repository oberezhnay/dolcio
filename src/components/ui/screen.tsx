import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

export interface ScreenProps {
  children: ReactNode;
  /** scrollable content (forms); lists bring their own FlatList */
  scroll?: boolean;
  /** pinned at the bottom: summary + Save/Cancel */
  footer?: ReactNode;
}

/** Screen background, safe area and side padding. */
export function Screen({ children, scroll = false, footer }: ScreenProps) {
  const { colors, spacing } = useTheme();
  const content = { padding: spacing.lg, gap: spacing.lg };

  return (
    <SafeAreaView
      testID="screen"
      edges={['bottom', 'left', 'right']}
      style={[styles.root, { backgroundColor: colors.background }]}>
      {scroll ? (
        <ScrollView contentContainerStyle={content} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.root, content]}>{children}</View>
      )}
      {footer && (
        <View
          style={[
            styles.footer,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
              padding: spacing.lg,
              paddingTop: spacing.md,
              gap: spacing.sm,
            },
          ]}>
          {footer}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
