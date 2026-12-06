'use client';

import {
  DEFAULT_THEME,
  THEME_FONTS,
  THEME_PRESETS,
  themeFont,
  themePreset,
  type CourseModel,
  type CourseTheme,
  type ThemeFont,
  type ThemePresetId,
} from '@richardmcquiston01/lms-package-maker-model';
import type { ReactNode } from 'react';
import { SettingsSection } from './SettingsSection';

interface ThemeSettingsProps {
  readonly course: CourseModel;
  readonly onChange: (theme: CourseTheme | undefined) => void;
}

/** The look of the player: a colour preset and a font, all checked for AA contrast. */
export function ThemeSettings({
  course,
  onChange,
}: ThemeSettingsProps): ReactNode {
  const current: CourseTheme = course.theme ?? DEFAULT_THEME;
  const change = (next: Partial<CourseTheme>): void => {
    const theme: CourseTheme = { ...current, ...next };
    onChange(
      theme.preset === DEFAULT_THEME.preset && theme.font === DEFAULT_THEME.font
        ? undefined
        : theme
    );
  };
  return (
    <SettingsSection
      title="Theme"
      summary={`${themePreset(current.preset).label}, ${themeFont(current.font).label}`}
    >
      <fieldset className="mt-2">
        <legend className="sr-only">Colours</legend>
        {THEME_PRESETS.map((preset): ReactNode => (
          <label
            key={preset.id}
            className="mt-1 flex items-start gap-2 text-sm"
          >
            <input
              type="radio"
              name="theme-preset"
              checked={current.preset === preset.id}
              onChange={(): void =>
                change({ preset: preset.id as ThemePresetId })
              }
              className="mt-1"
            />
            <span>
              <span
                aria-hidden="true"
                className="mr-2 inline-block h-3 w-3 rounded-full border border-slate-400 align-middle"
                style={{ backgroundColor: preset.light.accent }}
              />
              {preset.label}
              <span className="block text-xs text-slate-500">
                {preset.description}
              </span>
            </span>
          </label>
        ))}
      </fieldset>
      <label className="mt-3 block text-sm">
        <span className="block">Font</span>
        <select
          value={current.font}
          onChange={(event): void =>
            change({ font: event.target.value as ThemeFont })
          }
          className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1"
        >
          {THEME_FONTS.map((font) => (
            <option key={font.id} value={font.id}>
              {font.label}
            </option>
          ))}
        </select>
      </label>
      <p className="mt-2 text-xs text-slate-500">
        Every colour choice meets WCAG 2.2 AA contrast in light and dark mode.
        The player follows the learner&apos;s light or dark setting.
      </p>
    </SettingsSection>
  );
}
