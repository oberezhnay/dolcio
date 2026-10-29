import type { ColorScheme } from './scheme';

/**
 * Semantic color tokens. Components use these names only, never raw colors
 * (PLAN.md §2, Themes).
 *
 * TODO(design): placeholder values, replace with the palette from the Claude Design mockup.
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
  danger: string;
  success: string;
  warning: string;
}

export const colors: Record<ColorScheme, ColorTokens> = {
  light: {
    background: '#FBF8F6',
    surface: '#FFFFFF',
    surfaceMuted: '#F2ECE8',
    border: '#E2D8D2',
    text: '#2B2220',
    textMuted: '#74665F',
    primary: '#B4536A',
    onPrimary: '#FFFFFF',
    danger: '#C0392B',
    success: '#2E7D4F',
    warning: '#B26A00',
  },
  dark: {
    background: '#171312',
    surface: '#221C1A',
    surfaceMuted: '#2D2522',
    border: '#3D3330',
    text: '#F3ECE9',
    textMuted: '#B3A49D',
    primary: '#E58BA0',
    onPrimary: '#2B1219',
    danger: '#EF7B6E',
    success: '#6BC48F',
    warning: '#E5A54B',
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
  sm: 6,
  md: 10,
  lg: 16,
  full: 999,
} as const;

export const typography = {
  caption: { fontSize: 12, lineHeight: 16 },
  body: { fontSize: 16, lineHeight: 22 },
  bodyStrong: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '600' },
  heading: { fontSize: 28, lineHeight: 34, fontWeight: '700' },
} as const;
