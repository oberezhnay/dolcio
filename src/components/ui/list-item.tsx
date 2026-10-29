import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './app-text';

export interface ListItemProps {
  title: string;
  subtitle?: string;
  /** right-aligned value, usually an amount */
  value?: string;
  onPress?: () => void;
  /** no bottom divider (last row of a List) */
  last?: boolean;
}

/** Row for use inside a List card. Shows a chevron when pressable. */
export function ListItem({ title, subtitle, value, onPress, last = false }: ListItemProps) {
  const { colors, spacing } = useTheme();

  const content = (
    <>
      <View style={styles.grow}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {title}
        </AppText>
        {subtitle && (
          <AppText variant="caption" color="textMuted" numberOfLines={1}>
            {subtitle}
          </AppText>
        )}
      </View>
      {value && <AppText variant="money">{value}</AppText>}
      {onPress && (
        <AppText color="textMuted" style={styles.chevron}>
          ›
        </AppText>
      )}
    </>
  );

  const rowStyle = [
    styles.row,
    {
      gap: spacing.md,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      borderBottomColor: colors.border,
      borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth,
    },
  ];

  if (!onPress) {
    return <View style={rowStyle}>{content}</View>;
  }

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [rowStyle, pressed && { backgroundColor: colors.surfaceMuted }]}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
  },
  grow: {
    flex: 1,
    minWidth: 0,
  },
  chevron: {
    fontSize: 20,
  },
});
