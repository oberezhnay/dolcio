import { Pressable, StyleSheet } from 'react-native';

import { useTheme } from '@/theme';

import { AppText, type TextColor } from './app-text';

export interface IconButtonProps {
  /** a glyph such as "✕"; hidden from screen readers */
  icon: string;
  /** what the button does, read by screen readers */
  label: string;
  onPress: () => void;
  color?: TextColor;
}

/** 48×48 tap target with a single glyph (design: .icon-btn). */
export function IconButton({ icon, label, onPress, color = 'textMuted' }: IconButtonProps) {
  const { colors, radius } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { borderRadius: radius.md },
        pressed && { backgroundColor: colors.surfaceMuted },
      ]}>
      <AppText color={color} style={styles.icon} importantForAccessibility="no" aria-hidden>
        {icon}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    fontSize: 18,
  },
});
