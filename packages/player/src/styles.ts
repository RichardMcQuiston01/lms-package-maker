import {
  DEFAULT_THEME,
  themeFont,
  themePreset,
  type CourseTheme,
  type ThemeColors,
} from '@richardmcquiston01/lms-package-maker-model';

/**
 * Stylesheet of the generated player. Plain CSS, no external requests.
 *
 * Every colour is set explicitly for light and dark so text, controls and
 * borders keep the WCAG 2.2 AA contrast (4.5:1 for text, 3:1 for the edges of
 * controls) whatever the host page or the browser default is.
 */
function variables(colors: ThemeColors, indent: string): string {
  return [
    `--bg: ${colors.bg}; --fg: ${colors.fg}; --muted: ${colors.muted};`,
    `--accent: ${colors.accent}; --on-accent: ${colors.onAccent}; --link: ${colors.link};`,
    `--border: ${colors.border}; --soft: ${colors.soft};`,
    `--ok: ${colors.ok}; --bad: ${colors.bad}; --focus: ${colors.focus};`,
  ]
    .map((line: string): string => `${indent}${line}`)
    .join('\n');
}

/** The stylesheet for a course's theme; no theme gives the default blue look. */
export function buildPlayerCss(theme: CourseTheme = DEFAULT_THEME): string {
  const preset = themePreset(theme.preset);
  const fontStack: string = themeFont(theme.font).stack;
  return `:root {
  color-scheme: light dark;
${variables(preset.light, '  ')}
}
@media (prefers-color-scheme: dark) {
  :root {
${variables(preset.dark, '    ')}
  }
}
* { box-sizing: border-box; }
html { background: var(--bg); color: var(--fg); }
body { margin: 0; font: 16px/1.6 ${fontStack}; background: var(--bg); color: var(--fg); display: grid; grid-template-columns: minmax(12rem, 18rem) 1fr; min-height: 100vh; }
a { color: var(--link); }
.lpm-skip { position: absolute; left: .5rem; top: -4rem; padding: .5rem 1rem; background: var(--bg); color: var(--link); border: 2px solid var(--focus); border-radius: .375rem; z-index: 1; }
.lpm-skip:focus { top: .5rem; }
.lpm-nav { padding: 1rem; border-right: 1px solid var(--border); overflow-y: auto; }
.lpm-nav h1 { font-size: 1.1rem; margin: 0 0 1rem; }
.lpm-nav h2 { font-size: .85rem; text-transform: uppercase; letter-spacing: .05em; margin: 1rem 0 .25rem; color: var(--muted); }
.lpm-nav ol { list-style: none; margin: 0; padding: 0; }
.lpm-nav button { width: 100%; min-height: 2rem; text-align: left; padding: .4rem .6rem; border: 0; border-radius: .375rem; background: none; color: inherit; font: inherit; cursor: pointer; }
.lpm-nav button:hover { background: var(--soft); }
.lpm-nav button[aria-current="page"] { background: var(--accent); color: var(--on-accent); }
.lpm-main { padding: 1.5rem 2rem; max-width: 60rem; }
.lpm-main:focus { outline: none; }
.lpm-main progress { width: 100%; height: .5rem; accent-color: var(--accent); }
.lpm-page img, .lpm-page video { max-width: 100%; height: auto; }
.lpm-page audio { width: 100%; }
.lpm-page table { border-collapse: collapse; max-width: 100%; }
.lpm-page th, .lpm-page td { border: 1px solid var(--border); padding: .35rem .6rem; text-align: left; }
.lpm-quiz { margin-top: 1.5rem; }
.lpm-question { margin: 0 0 1.25rem; padding: 1rem; border: 1px solid var(--border); border-radius: .5rem; }
.lpm-question legend { font-weight: 600; padding: 0 .25rem; }
.lpm-points, .lpm-hint { font-weight: 400; font-size: .85rem; color: var(--muted); }
.lpm-hint { display: block; margin-bottom: .25rem; }
.lpm-choice { display: flex; gap: .5rem; align-items: flex-start; padding: .25rem 0; min-height: 1.5rem; cursor: pointer; }
.lpm-choice input { margin-top: .35rem; accent-color: var(--accent); }
.lpm-question.is-correct { border-color: var(--ok); border-width: 2px; }
.lpm-question.is-wrong { border-color: var(--bad); border-width: 2px; }
.lpm-feedback { font-weight: 600; margin: .5rem 0 0; }
.lpm-feedback:empty { margin: 0; }
.lpm-question.is-correct .lpm-feedback { color: var(--ok); }
.lpm-question.is-wrong .lpm-feedback { color: var(--bad); }
.lpm-explanation { margin: .25rem 0 0; color: var(--muted); }
.lpm-quiz-actions { display: flex; gap: .75rem; }
.lpm-quiz-actions button { padding: .5rem 1rem; border: 1px solid var(--accent); border-radius: .375rem; background: var(--accent); color: var(--on-accent); font: inherit; cursor: pointer; }
.lpm-quiz-actions button[data-action="retry"] { background: none; color: inherit; border-color: var(--border); }
.lpm-quiz-result { margin-top: .75rem; font-weight: 600; }
.lpm-quiz-result:empty { margin: 0; }
.lpm-controls { display: flex; justify-content: space-between; margin-top: 2rem; }
.lpm-controls button { padding: .5rem 1rem; border: 1px solid var(--border); border-radius: .375rem; background: none; color: inherit; font: inherit; cursor: pointer; }
#lpm-quiz-summary { font-weight: 600; margin: 0 0 .5rem; }
#lpm-quiz-summary:empty { margin: 0; }
#lpm-status { min-height: 1.5rem; color: var(--muted); }
#lpm-notice { margin: 0 0 .75rem; padding: .5rem .75rem; border: 1px solid currentColor; border-radius: .25rem; }
a:focus-visible, button:focus-visible, input:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
@media (max-width: 40rem) { body { grid-template-columns: 1fr; } .lpm-nav { border-right: 0; border-bottom: 1px solid var(--border); } .lpm-main { padding: 1rem; } }
@media (prefers-reduced-motion: reduce) { * { scroll-behavior: auto !important; } }
`;
}

/** The stylesheet of a course with no theme. */
export const playerCss: string = buildPlayerCss();
