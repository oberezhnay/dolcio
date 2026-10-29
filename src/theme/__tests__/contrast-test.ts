import { badgeBackground, colors, type ColorTokens } from '../tokens';
import type { ColorScheme } from '../scheme';

// WCAG 2.x relative luminance and contrast ratio.
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** [foreground, background] pairs that carry text. */
function textPairs(scheme: ColorScheme): [string, string, string][] {
  const c: ColorTokens = colors[scheme];
  const badge = c[badgeBackground[scheme]];
  const onSurfaces = (name: string, fg: string): [string, string, string][] => [
    [`${name} on background`, fg, c.background],
    [`${name} on surface`, fg, c.surface],
    [`${name} on surfaceMuted`, fg, c.surfaceMuted],
  ];
  return [
    ...onSurfaces('text', c.text),
    ...onSurfaces('textMuted', c.textMuted),
    ...onSurfaces('danger', c.danger),
    ...onSurfaces('success', c.success),
    ...onSurfaces('warning', c.warning),
    // status colors: badge text on the badge background, and status text in lists
    ...Object.entries(c.status).flatMap(([s, fg]): [string, string, string][] => [
      [`status.${s} on badge`, fg, badge],
      [`status.${s} on surface`, fg, c.surface],
      [`status.${s} on background`, fg, c.background],
    ]),
    ['onPrimary on primary', c.onPrimary, c.primary],
    ['onAccent on accent', c.onAccent, c.accent],
    ['primary (text button) on surface', c.primary, c.surface],
  ];
}

describe.each(['light', 'dark'] as const)('%s theme', (scheme) => {
  test('every text color reaches 4.5:1 against its background', () => {
    const failing = textPairs(scheme)
      .map(([name, fg, bg]) => ({ name, ratio: Number(contrast(fg, bg).toFixed(2)) }))
      .filter(({ ratio }) => ratio < 4.5);

    expect(failing).toEqual([]);
  });
});
