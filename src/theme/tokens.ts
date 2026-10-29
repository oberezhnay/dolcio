import type { TextStyle } from 'react-native';

import type { ColorScheme } from './scheme';

/**
 * Semantic color tokens. Components use these names only, never raw colors
 * (PLAN.md §2, Themes). Values: Dolcio design system "Plum" (Claude Design).
 */
export interface ColorTokens {
  background: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  onPrimary: string;
  /** soft accent: chips, highlights, background glow */
  accent: string;
  onAccent: string;
  danger: string;
  success: string;
  warning: string;
  /** order status: badges and calendar dots */
  status: {
    pending: string;
    confirmed: string;
    in_progress: string;
    done: string;
    cancelled: string;
  };
}

export const colors: Record<ColorScheme, ColorTokens> = {
  light: {
    background: '#FBF6F8',
    surface: '#FFFFFF',
    surfaceMuted: '#F2E6EC',
    border: '#E4D0DA',
    text: '#2A1B24',
    textMuted: '#6B5562',
    primary: '#7A2E5C',
    onPrimary: '#FFFFFF',
    accent: '#E9B7D0',
    onAccent: '#2A1020',
    danger: '#B3261E',
    success: '#3F6B3A',
    warning: '#8A5A00',
    status: {
      pending: '#6F6358',
      confirmed: '#4A5C7A',
      in_progress: '#7D5C6E',
      done: '#4D6B3F',
      cancelled: '#6F6A64',
    },
  },
  dark: {
    background: '#1A1217',
    surface: '#261A21',
    surfaceMuted: '#33232C',
    border: '#4A3541',
    text: '#F6EAF0',
    textMuted: '#C4AFBB',
    primary: '#E8A9CB',
    onPrimary: '#2A1020',
    accent: '#C98BAE',
    onAccent: '#2A1020',
    danger: '#F2A097',
    success: '#A9D39B',
    warning: '#EBC36E',
    status: {
      pending: '#CFC8BE',
      confirmed: '#E0CFC4',
      in_progress: '#D9B8C0',
      done: '#B9C29E',
      cancelled: '#B8B1AA',
    },
  },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 20,
  full: 999,
} as const;

/**
 * Manrope by weight. On Android a custom font needs one family per weight,
 * so styles set fontFamily instead of fontWeight.
 */
export const fonts = {
  regular: 'Manrope_400Regular',
  semiBold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
} as const;

export const typography = {
  caption: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontFamily: fonts.semiBold, fontSize: 16, lineHeight: 24 },
  title: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 28 },
  heading: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 32 },
  /** amounts: equal-width digits so columns line up */
  money: {
    fontFamily: fonts.semiBold,
    fontSize: 18,
    lineHeight: 24,
    fontVariant: ['tabular-nums'],
  },
} satisfies Record<string, TextStyle>;

/** Badge background per theme, as in the design: surface in light, surfaceMuted in dark. */
export const badgeBackground: Record<ColorScheme, keyof Omit<ColorTokens, 'status'>> = {
  light: 'surface',
  dark: 'surfaceMuted',
};
