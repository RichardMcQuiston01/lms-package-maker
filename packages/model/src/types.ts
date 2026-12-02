/** Current version of the Course Model schema. */
export const COURSE_MODEL_VERSION = 1;

/** A successful or failed result that callers must check. */
export type Result<TValue> =
  | { readonly ok: true; readonly value: TValue }
  | { readonly ok: false; readonly errors: readonly string[] };

export type CompletionRule =
  | { readonly kind: 'viewAll' }
  | { readonly kind: 'passQuiz'; readonly minScorePercent: number };

/**
 * How the learner may move between modules when the course is sequenced.
 * - `free`: any module, in any order.
 * - `ordered`: modules are reached one after another, in course order.
 * - `locked`: any module, but nobody moves past a module that is not complete.
 */
export type SequencingMode = 'free' | 'ordered' | 'locked';

/**
 * Splits a course into one launchable unit per module, with rules for moving
 * between them. Only standards that have sequencing (SCORM 2004) use it; the
 * others still deliver the whole course as one unit.
 */
export interface CourseSequencing {
  readonly mode: SequencingMode;
}

export type ThemePresetId =
  'default' | 'ocean' | 'forest' | 'plum' | 'contrast';

export type ThemeFont = 'sans' | 'serif' | 'wide';

/**
 * How the player looks. Only presets are allowed, so every colour pair has
 * been checked for WCAG 2.2 AA contrast in light and dark mode.
 */
export interface CourseTheme {
  readonly preset: ThemePresetId;
  readonly font: ThemeFont;
}

export interface Choice {
  readonly id: string;
  /** Plain text; it is escaped wherever it is shown. */
  readonly text: string;
}

/**
 * A multiple-choice question. `single` has exactly one right answer;
 * `multiple` is right only when the learner picks exactly the right set.
 */
export interface Question {
  readonly id: string;
  readonly kind: 'single' | 'multiple';
  /** Plain text; it is escaped wherever it is shown. */
  readonly prompt: string;
  readonly choices: readonly Choice[];
  readonly correctChoiceIds: readonly string[];
  /** Whole points the question is worth. */
  readonly points: number;
  /** Plain text shown after the learner answers. */
  readonly explanation?: string;
}

export interface Page {
  readonly id: string;
  readonly title: string;
  /** Sanitised HTML body for this page. */
  readonly html: string;
  /** Questions shown under the body. A page with questions is a quiz page. */
  readonly questions?: readonly Question[];
}

export interface Module {
  readonly id: string;
  readonly title: string;
  readonly pages: readonly Page[];
}

/** Standards-neutral description of a course; the only thing the editor writes. */
export interface CourseModel {
  readonly modelVersion: typeof COURSE_MODEL_VERSION;
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly language: string;
  readonly completion: CompletionRule;
  /** Absent means one unit with no sequencing, the default. */
  readonly sequencing?: CourseSequencing;
  /** Absent means the default blue theme with the sans-serif font. */
  readonly theme?: CourseTheme;
  readonly modules: readonly Module[];
}
