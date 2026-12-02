import type { CourseTheme, ThemeFont, ThemePresetId } from './types.js';

/** The colours of one mode (light or dark) of a theme. */
export interface ThemeColors {
  readonly bg: string;
  readonly fg: string;
  readonly muted: string;
  readonly accent: string;
  readonly onAccent: string;
  readonly link: string;
  readonly border: string;
  readonly soft: string;
  readonly ok: string;
  readonly bad: string;
  readonly focus: string;
}

export interface ThemePreset {
  readonly id: ThemePresetId;
  readonly label: string;
  readonly description: string;
  readonly light: ThemeColors;
  readonly dark: ThemeColors;
}

export interface ThemeFontChoice {
  readonly id: ThemeFont;
  readonly label: string;
  /** A CSS font stack made only of fonts every device already has. */
  readonly stack: string;
}

export const THEME_FONTS: readonly ThemeFontChoice[] = [
  { id: 'sans', label: 'Clean sans-serif', stack: 'system-ui, sans-serif' },
  {
    id: 'serif',
    label: 'Classic serif',
    stack: "'Iowan Old Style', Georgia, 'Times New Roman', serif",
  },
  {
    id: 'wide',
    label: 'Wide and open',
    stack: "Verdana, Tahoma, 'DejaVu Sans', sans-serif",
  },
];

/**
 * Every preset meets WCAG 2.2 AA in both modes: 4.5:1 for text, 3:1 for the
 * edges of controls and the focus ring. The model tests check each pair, so a
 * new preset cannot ship with a colour that fails.
 */
export const THEME_PRESETS: readonly ThemePreset[] = [
  {
    id: 'default',
    label: 'Blue',
    description: 'Neutral and familiar.',
    light: {
      bg: '#ffffff',
      fg: '#1a1a1a',
      muted: '#4b5563',
      accent: '#1d4ed8',
      onAccent: '#ffffff',
      link: '#1d4ed8',
      border: '#6b7280',
      soft: '#e5e7eb',
      ok: '#166534',
      bad: '#b91c1c',
      focus: '#1d4ed8',
    },
    dark: {
      bg: '#121212',
      fg: '#f3f4f6',
      muted: '#c4c9d1',
      accent: '#2563eb',
      onAccent: '#ffffff',
      link: '#93c5fd',
      border: '#8b93a0',
      soft: '#2a2d33',
      ok: '#4ade80',
      bad: '#f87171',
      focus: '#93c5fd',
    },
  },
  {
    id: 'ocean',
    label: 'Ocean',
    description: 'Calm teal.',
    light: {
      bg: '#ffffff',
      fg: '#10242b',
      muted: '#44545b',
      accent: '#0e7490',
      onAccent: '#ffffff',
      link: '#0e7490',
      border: '#68808a',
      soft: '#e1eff2',
      ok: '#166534',
      bad: '#b91c1c',
      focus: '#0e7490',
    },
    dark: {
      bg: '#0f1b1f',
      fg: '#f1f5f6',
      muted: '#c0ccd0',
      accent: '#0e7490',
      onAccent: '#ffffff',
      link: '#67e8f9',
      border: '#7f9ba5',
      soft: '#1f3138',
      ok: '#4ade80',
      bad: '#f87171',
      focus: '#67e8f9',
    },
  },
  {
    id: 'forest',
    label: 'Forest',
    description: 'Natural green.',
    light: {
      bg: '#ffffff',
      fg: '#14231a',
      muted: '#455549',
      accent: '#15803d',
      onAccent: '#ffffff',
      link: '#166534',
      border: '#68786d',
      soft: '#e4eee7',
      ok: '#166534',
      bad: '#b91c1c',
      focus: '#15803d',
    },
    dark: {
      bg: '#101712',
      fg: '#f1f5f2',
      muted: '#c3cdc5',
      accent: '#15803d',
      onAccent: '#ffffff',
      link: '#86efac',
      border: '#86978a',
      soft: '#1f2b22',
      ok: '#4ade80',
      bad: '#f87171',
      focus: '#86efac',
    },
  },
  {
    id: 'plum',
    label: 'Plum',
    description: 'Warm purple.',
    light: {
      bg: '#ffffff',
      fg: '#1f1426',
      muted: '#52475a',
      accent: '#7e22ce',
      onAccent: '#ffffff',
      link: '#7e22ce',
      border: '#7b6f86',
      soft: '#efe7f6',
      ok: '#166534',
      bad: '#b91c1c',
      focus: '#7e22ce',
    },
    dark: {
      bg: '#17101c',
      fg: '#f5f1f8',
      muted: '#cfc6d6',
      accent: '#9333ea',
      onAccent: '#ffffff',
      link: '#d8b4fe',
      border: '#9a8fa6',
      soft: '#2b2133',
      ok: '#4ade80',
      bad: '#f87171',
      focus: '#d8b4fe',
    },
  },
  {
    id: 'contrast',
    label: 'High contrast',
    description: 'Black and white with strong edges, for low vision.',
    light: {
      bg: '#ffffff',
      fg: '#000000',
      muted: '#333333',
      accent: '#0000cc',
      onAccent: '#ffffff',
      link: '#0000cc',
      border: '#000000',
      soft: '#e6e6e6',
      ok: '#005a1e',
      bad: '#a00000',
      focus: '#0000cc',
    },
    dark: {
      bg: '#000000',
      fg: '#ffffff',
      muted: '#e0e0e0',
      accent: '#ffff00',
      onAccent: '#000000',
      link: '#66ccff',
      border: '#ffffff',
      soft: '#262626',
      ok: '#66ff99',
      bad: '#ff8080',
      focus: '#ffff00',
    },
  },
];

export const DEFAULT_THEME: CourseTheme = { preset: 'default', font: 'sans' };

/** The preset for `id`; an unknown id gives the default so a bad value cannot break a package. */
export function themePreset(id: ThemePresetId): ThemePreset {
  return (
    THEME_PRESETS.find((preset: ThemePreset): boolean => preset.id === id) ??
    (THEME_PRESETS[0] as ThemePreset)
  );
}

export function themeFont(id: ThemeFont): ThemeFontChoice {
  return (
    THEME_FONTS.find((font: ThemeFontChoice): boolean => font.id === id) ??
    (THEME_FONTS[0] as ThemeFontChoice)
  );
}

function channel(hex: string, start: number): number {
  const value: number = parseInt(hex.slice(start, start + 2), 16) / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

/** WCAG contrast ratio (1 to 21) between two `#rrggbb` colours. */
export function contrastRatio(first: string, second: string): number {
  const luminance = (hex: string): number =>
    0.2126 * channel(hex, 1) +
    0.7152 * channel(hex, 3) +
    0.0722 * channel(hex, 5);
  const [lighter, darker] = [luminance(first), luminance(second)].sort(
    (a: number, b: number): number => b - a
  ) as [number, number];
  return (lighter + 0.05) / (darker + 0.05);
}
