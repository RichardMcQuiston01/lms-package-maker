import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect } from 'bun:test';
import { html5Exporter } from '@richardmcquiston01/lms-package-maker-exporter-html5';
import type { PackageFiles } from '@richardmcquiston01/lms-package-maker-exporters';
import {
  THEME_FONTS,
  THEME_PRESETS,
  type CourseModel,
} from '@richardmcquiston01/lms-package-maker-model';
import type { Browser, Page } from 'playwright-core';
import { launchBrowser, ORIGIN, serve } from './browser';
import { loadReactiveLms, testIf, type ReactiveLms } from './reactiveLms';

// Gated like the other browser tests: they run where Chromium and the pinned
// checkout are installed (CI), and are skipped locally otherwise.
const reactiveLms: ReactiveLms | null = await loadReactiveLms();

/** The WCAG 2.2 A and AA rules axe-core can check on a rendered page. */
const WCAG_TAGS: readonly string[] = [
  'wcag2a',
  'wcag2aa',
  'wcag21a',
  'wcag21aa',
  'wcag22aa',
];

const PIXEL =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

const question = (id: string, kind: 'single' | 'multiple') => ({
  id,
  kind,
  prompt: `Which is right (${id})?`,
  choices: [
    { id: 'a', text: 'Right answer' },
    { id: 'b', text: 'Wrong answer' },
    { id: 'c', text: 'Another wrong answer' },
  ],
  correctChoiceIds: ['a'],
  points: 1,
  explanation: 'Because it is.',
});

/** Every kind of content the player can show. */
const course: CourseModel = {
  modelVersion: 1,
  id: 'a11y-course',
  title: 'Accessibility Course',
  description: 'Content for the accessibility checks',
  language: 'en',
  completion: { kind: 'passQuiz', minScorePercent: 60 },
  modules: [
    {
      id: 'm1',
      title: 'Reading',
      pages: [
        {
          id: 'p1',
          title: 'Text and media',
          html: `<h3>A heading</h3><p>Some <strong>strong</strong>, <em>emphasised</em> text and a <a href="https://example.com/guide">guide to the topic</a>.</p>
<h4>A smaller heading</h4><ul><li>One</li><li>Two</li></ul>
<figure><img src="${PIXEL}" alt="A single white pixel"><figcaption>A figure</figcaption></figure>
<table><caption>Scores</caption><thead><tr><th scope="col">Name</th><th scope="col">Score</th></tr></thead><tbody><tr><td>Ada</td><td>9</td></tr></tbody></table>`,
        },
        { id: 'p2', title: 'Second page', html: '<p>More text.</p>' },
      ],
    },
    {
      id: 'm2',
      title: 'Quiz',
      pages: [
        {
          id: 'p3',
          title: 'Questions',
          html: '<p>Answer these.</p>',
          questions: [question('q1', 'single'), question('q2', 'multiple')],
        },
      ],
    },
  ],
};

const exported = html5Exporter.export(course);
if (!exported.ok) {
  throw new Error(exported.errors.join('; '));
}
const files: PackageFiles = exported.value;
let browser: Browser | null = null;
let axeSource = '';

beforeAll(async (): Promise<void> => {
  if (reactiveLms !== null) {
    browser = await launchBrowser();
    axeSource = await readFile(
      new URL(import.meta.resolve('axe-core/axe.min.js')),
      'utf8'
    );
  }
});
afterAll(async (): Promise<void> => {
  await browser?.close();
});

async function open(
  colorScheme: 'light' | 'dark',
  width: number,
  served: PackageFiles = files
): Promise<Page> {
  const page: Page = await (browser as Browser).newPage({
    colorScheme,
    viewport: { width, height: 800 },
  });
  await serve(page, '', served);
  await page.goto(`${ORIGIN}/index.html`);
  await page.locator('[data-action="next"]').waitFor();
  return page;
}

/** Runs axe-core on the current state of the page and describes every violation. */
async function audit(page: Page): Promise<string[]> {
  await page.addScriptTag({ content: axeSource });
  const results = await page.evaluate(async (tags: readonly string[]) => {
    const found = await (window as any).axe.run(document, {
      runOnly: { type: 'tag', values: [...tags] },
    });
    return found.violations.map((violation: any) => ({
      id: violation.id,
      help: violation.help,
      targets: violation.nodes.map((node: any) => node.target.join(' ')),
      summaries: violation.nodes.map(
        (node: any) => node.failureSummary as string
      ),
    }));
  }, WCAG_TAGS);
  return results.map(
    (violation: {
      id: string;
      help: string;
      targets: string[];
      summaries: string[];
    }): string =>
      `${violation.id}: ${violation.help} at ${violation.targets.join(' | ')} (${violation.summaries.join(' / ').replace(/\s+/g, ' ')})`
  );
}

const goToPage = (page: Page, index: number) =>
  page.locator(`[data-nav-index="${index}"]`).click();

/** Audits every page and the answered quiz; returns what axe found. */
async function auditEverything(page: Page): Promise<string[]> {
  const found: string[] = [];
  for (const index of [0, 1, 2]) {
    await goToPage(page, index);
    found.push(...(await audit(page)).map((v) => `page ${index}: ${v}`));
  }
  // A wrong answer and a right one, so both kinds of feedback are shown.
  await page.getByLabel('Wrong answer').first().check();
  await page.getByLabel('Right answer').nth(1).check();
  await page.getByRole('button', { name: 'Submit answers' }).click();
  found.push(...(await audit(page)).map((v) => `answered: ${v}`));
  return found;
}

describe('the player against WCAG 2.2 A and AA (axe-core)', () => {
  for (const colorScheme of ['light', 'dark'] as const) {
    for (const width of [1280, 320]) {
      testIf(reactiveLms !== null)(
        `has no violations in ${colorScheme} mode at ${width}px wide, on every page and quiz state`,
        async () => {
          const page: Page = await open(colorScheme, width);
          const found: string[] = await auditEverything(page);
          await page.close();
          expect(found).toEqual([]);
        },
        120_000
      );
    }
  }

  // Each preset, in both colour schemes; the font changes no colour, so one
  // font per preset (cycling through them) covers the layout of each.
  THEME_PRESETS.forEach((preset, presetIndex): void => {
    const font = THEME_FONTS[presetIndex % THEME_FONTS.length]!;
    const themed = html5Exporter.export({
      ...course,
      theme: { preset: preset.id, font: font.id },
    });
    if (!themed.ok) {
      throw new Error(themed.errors.join('; '));
    }
    for (const colorScheme of ['light', 'dark'] as const) {
      testIf(reactiveLms !== null)(
        `theme '${preset.id}' with the '${font.id}' font has no violations in ${colorScheme} mode`,
        async () => {
          const page: Page = await open(colorScheme, 1280, themed.value);
          const found: string[] = await auditEverything(page);
          await page.close();
          expect(found).toEqual([]);
        },
        120_000
      );
    }
  });
});
