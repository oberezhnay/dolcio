import { StyleSheet, View, type ViewProps } from 'react-native';

import { useTheme } from '@/theme';

export interface CardProps extends ViewProps {
  /** no inner padding, for lists of ListItem rows */
  flush?: boolean;
}

/** Surface with a border and large radius. Also the container for ListItem rows. */
export function Card({ flush = false, style, ...props }: CardProps) {
  const { colors, radius, spacing } = useTheme();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.lg,
          padding: flush ? 0 : spacing.lg,
        },
        style,
      ]}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    // design: 0 1px 2px rgba(0,0,0,.06)
    boxShadow: '0 1px 2px rgba(0, 0, 0, 0.06)',
  },
});
