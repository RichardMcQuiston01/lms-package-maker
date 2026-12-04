import { describe, expect, test } from 'bun:test';
import {
  contrastRatio,
  THEME_PRESETS,
  themePreset,
  type ThemeColors,
} from './theme.js';

/** [text colour, background colour, least ratio, what it is] for WCAG 2.2 AA. */
function requiredPairs(
  colors: ThemeColors
): readonly [string, string, number, string][] {
  return [
    [colors.fg, colors.bg, 4.5, 'text on the page'],
    [colors.muted, colors.bg, 4.5, 'secondary text on the page'],
    [colors.fg, colors.soft, 4.5, 'text on a hovered contents item'],
    [colors.link, colors.bg, 4.5, 'links'],
    [colors.onAccent, colors.accent, 4.5, 'text on a button or current item'],
    [colors.ok, colors.bg, 4.5, 'correct-answer feedback'],
    [colors.bad, colors.bg, 4.5, 'wrong-answer feedback'],
    [colors.accent, colors.bg, 3, 'the edge of a button'],
    [colors.border, colors.bg, 3, 'borders of controls'],
    [colors.focus, colors.bg, 3, 'the focus ring'],
  ];
}

describe('theme presets meet WCAG 2.2 AA', () => {
  for (const preset of THEME_PRESETS) {
    for (const mode of ['light', 'dark'] as const) {
      test(`${preset.id} (${mode})`, () => {
        const failures: string[] = [];
        for (const [first, second, least, what] of requiredPairs(
          preset[mode]
        )) {
          const ratio: number = contrastRatio(first, second);
          if (ratio < least) {
            failures.push(
              `${what}: ${first} on ${second} is ${ratio.toFixed(2)}:1, needs ${least}:1`
            );
          }
        }
        expect(failures).toEqual([]);
      });
    }
  }

  test('every colour is a #rrggbb value', () => {
    for (const preset of THEME_PRESETS) {
      for (const colors of [preset.light, preset.dark]) {
        for (const value of Object.values(colors)) {
          expect(value).toMatch(/^#[0-9a-f]{6}$/);
        }
      }
    }
  });
});

test('contrastRatio matches the WCAG reference values', () => {
  expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
  expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 5);
});

test('an unknown preset id falls back to the default', () => {
  expect(themePreset('nope' as never).id).toBe('default');
});
