import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './app-text';
import { Button } from './button';
import { Card } from './card';

export interface EmptyStateProps {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}

/** "Nothing here yet" card with an optional primary action. */
export function EmptyState({ title, actionLabel, onAction }: EmptyStateProps) {
  const { colors, spacing } = useTheme();

  return (
    <Card style={[styles.card, { paddingVertical: spacing.xxl, gap: spacing.md }]}>
      <View style={[styles.circle, { backgroundColor: colors.surfaceMuted }]}>
        <AppText variant="heading" color="textMuted">
          +
        </AppText>
      </View>
      <AppText variant="title" style={styles.title}>
        {title}
      </AppText>
      {actionLabel && onAction && <Button label={actionLabel} onPress={onAction} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
  },
  circle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    textAlign: 'center',
  },
});
