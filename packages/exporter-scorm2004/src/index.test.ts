import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, test } from 'bun:test';
import { unzipSync } from 'fflate';
import { validateXML } from 'xmllint-wasm';
import { zipPackage } from '@richardmcquiston01/lms-package-maker-exporters';
import type { CourseModel } from '@richardmcquiston01/lms-package-maker-model';
import {
  buildScorm2004Manifest,
  scorm2004Exporter,
  scorm2004SchemaFiles,
} from './index.js';

const course: CourseModel = {
  modelVersion: 1,
  id: '1 weird/id & more',
  title: 'Safety <101> & "Health"',
  description: '',
  language: 'en',
  completion: { kind: 'viewAll' },
  modules: [
    {
      id: 'm1',
      title: 'Intro',
      pages: [{ id: 'p1', title: 'Hi', html: '<p>Hi</p>' }],
    },
  ],
};

const quizCourse: CourseModel = {
  ...course,
  completion: { kind: 'passQuiz', minScorePercent: 75 },
  modules: [
    {
      id: 'm1',
      title: 'Intro',
      pages: [
        {
          id: 'p1',
          title: 'Quiz',
          html: '<p>Quiz</p>',
          questions: [
            {
              id: 'q1',
              kind: 'single',
              prompt: 'Pick one',
              choices: [
                { id: 'a', text: 'A' },
                { id: 'b', text: 'B' },
              ],
              correctChoiceIds: ['a'],
              points: 1,
            },
          ],
        },
      ],
    },
  ],
};

/**
 * Imports every namespace the manifest uses, so the ADL and sequencing
 * elements are checked rather than skipped.
 */
const COMBINED_SCHEMA = `<?xml version="1.0"?>
<xsd:schema xmlns:xsd="http://www.w3.org/2001/XMLSchema">
  <xsd:import namespace="http://www.imsglobal.org/xsd/imscp_v1p1" schemaLocation="imscp_v1p1.xsd"/>
  <xsd:import namespace="http://www.adlnet.org/xsd/adlcp_v1p3" schemaLocation="adlcp_v1p3.xsd"/>
  <xsd:import namespace="http://www.adlnet.org/xsd/adlseq_v1p3" schemaLocation="adlseq_v1p3.xsd"/>
  <xsd:import namespace="http://www.adlnet.org/xsd/adlnav_v1p3" schemaLocation="adlnav_v1p3.xsd"/>
  <xsd:import namespace="http://www.imsglobal.org/xsd/imsss" schemaLocation="imsss_v1p0.xsd"/>
</xsd:schema>`;

async function validate(manifest: string): Promise<readonly string[]> {
  const result = await validateXML({
    xml: [{ fileName: 'imsmanifest.xml', contents: manifest }],
    schema: [{ fileName: 'combined.xsd', contents: COMBINED_SCHEMA }],
    preload: Object.entries(scorm2004SchemaFiles).map(
      ([fileName, contents]) => ({ fileName, contents })
    ),
  });
  return result.valid ? [] : result.errors.map((error) => error.message);
}

describe('scorm2004Exporter', () => {
  test('writes a SCORM 2004 4th Edition manifest listing every file', () => {
    const result = scorm2004Exporter.export(course);
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    const manifest: string = new TextDecoder().decode(
      result.value.get('imsmanifest.xml')
    );
    expect(manifest).toContain(
      '<schemaversion>2004 4th Edition</schemaversion>'
    );
    expect(manifest).toContain('adlcp:scormType="sco"');
    expect(manifest).toContain('href="index.html"');
    expect(manifest).toContain(
      '<title>Safety &lt;101&gt; &amp; &quot;Health&quot;</title>'
    );
    expect(manifest).toContain('identifier="MANIFEST-1_weird_id___more"');
    for (const name of result.value.keys()) {
      // The manifest and the schema files are not resource files.
      if (
        name !== 'imsmanifest.xml' &&
        !name.endsWith('.xsd') &&
        !name.endsWith('.dtd')
      ) {
        expect(manifest).toContain(`<file href="${name}"/>`);
      }
    }
  });

  test('tells the runtime to use the SCORM 2004 API first', () => {
    const result = scorm2004Exporter.export(course);
    expect(result.ok).toBe(true);
    if (result.ok) {
      const html: string = new TextDecoder().decode(
        result.value.get('index.html')
      );
      expect(html).toContain('"runtimeApi":"scorm2004"');
    }
  });

  test('exports a quiz course with its pass mark in the manifest', () => {
    const result = scorm2004Exporter.export(quizCourse);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(
        new TextDecoder().decode(result.value.get('imsmanifest.xml'))
      ).toContain('minNormalizedMeasure>0.75<');
      expect(
        new TextDecoder().decode(result.value.get('index.html'))
      ).toContain('"passPercent":75');
    }
  });

  test('zips deterministically with the manifest at the root', () => {
    const result = scorm2004Exporter.export(course);
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    const first = zipPackage(result.value);
    expect(first).toEqual(zipPackage(result.value));
    if (first.ok) {
      expect(Object.keys(unzipSync(first.value))).toContain('imsmanifest.xml');
    }
  });

  test('passes the player errors through', () => {
    const result = scorm2004Exporter.export({
      ...course,
      completion: { kind: 'passQuiz', minScorePercent: 80 },
    });
    expect(result.ok).toBe(false);
  });

  test('puts media in the package and refuses unsafe paths', () => {
    const withMedia = scorm2004Exporter.export(course, {
      assets: new Map([['media/a.png', new Uint8Array([1, 2, 3])]]),
    });
    expect(withMedia.ok).toBe(true);
    if (withMedia.ok) {
      expect(withMedia.value.get('media/a.png')).toEqual(
        new Uint8Array([1, 2, 3])
      );
      expect(
        new TextDecoder().decode(withMedia.value.get('imsmanifest.xml'))
      ).toContain('<file href="media/a.png"/>');
    }
    const escaping = scorm2004Exporter.export(course, {
      assets: new Map([['../evil.png', new Uint8Array([1])]]),
    });
    expect(escaping.ok).toBe(false);
  });
});

describe('SCORM 2004 manifest schema validation', () => {
  test('the generated manifest is valid', async () => {
    expect(await validate(buildScorm2004Manifest(course))).toEqual([]);
  });

  test('a manifest with a pass mark and media is valid', async () => {
    const manifest: string = buildScorm2004Manifest(quizCourse, [
      'media/a.png',
    ]);
    expect(manifest).toContain(
      '<imsss:minNormalizedMeasure>0.75</imsss:minNormalizedMeasure>'
    );
    expect(manifest).toContain('satisfiedByMeasure="true"');
    expect(await validate(manifest)).toEqual([]);
  });

  test('has no sequencing for a view-all course', () => {
    expect(buildScorm2004Manifest(course)).not.toContain('imsss:sequencing');
  });

  test('the check is real: a bad scormType is rejected', async () => {
    const broken: string = buildScorm2004Manifest(course).replace(
      'adlcp:scormType="sco"',
      'adlcp:scormType="bogus"'
    );
    const errors: readonly string[] = await validate(broken);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.join('\n')).toContain('scormType');
  });

  test('the check is real: a pass mark outside 0 to 1 is rejected', async () => {
    const broken: string = buildScorm2004Manifest(quizCourse).replace(
      '0.75',
      '1.5'
    );
    expect((await validate(broken)).length).toBeGreaterThan(0);
  });

  test('the check is real: a missing organizations element is rejected', async () => {
    const broken: string = buildScorm2004Manifest(course).replace(
      /<organizations[\s\S]*<\/organizations>/,
      ''
    );
    expect((await validate(broken)).length).toBeGreaterThan(0);
  });
});

describe('schema files in the package', () => {
  test('every vendored file is written at the package root', () => {
    const result = scorm2004Exporter.export(course);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(Object.keys(scorm2004SchemaFiles)).toHaveLength(17);
      for (const name of Object.keys(scorm2004SchemaFiles)) {
        expect(result.value.has(name)).toBe(true);
      }
    }
  });

  test('exported bytes match the vendored files and the NOTICE checksums', async () => {
    const result = scorm2004Exporter.export(course);
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    const directory: string = path.join(import.meta.dir, '..', 'schemas');
    const notice: string = await readFile(
      path.join(directory, 'NOTICE.md'),
      'utf8'
    );
    for (const name of Object.keys(scorm2004SchemaFiles)) {
      const onDisk: Buffer = await readFile(path.join(directory, name));
      const exported: Uint8Array | undefined = result.value.get(name);
      expect(Buffer.from(exported ?? new Uint8Array()).equals(onDisk)).toBe(
        true
      );
      const checksum: string = createHash('sha256')
        .update(onDisk)
        .digest('hex');
      // Prettier pads Markdown tables, so match the row loosely.
      const tick = '`';
      expect(notice).toMatch(
        new RegExp(`${tick}${name}${tick}\\s*\\|\\s*${tick}${checksum}${tick}`)
      );
    }
  });
});

describe('Exit button', () => {
  test('the package has an Exit course button', () => {
    const result = scorm2004Exporter.export(course);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(
        new TextDecoder().decode(result.value.get('index.html'))
      ).toContain('data-action="exit"');
    }
  });
});

describe('sequencing: one SCO per module', () => {
  const question = (id: string, points: number) => ({
    id,
    kind: 'single' as const,
    prompt: `Pick one (${id})`,
    choices: [
      { id: 'a', text: 'A' },
      { id: 'b', text: 'B' },
    ],
    correctChoiceIds: ['a'],
    points,
  });
  const threeModules: CourseModel = {
    ...course,
    modules: [
      {
        id: 'm1',
        title: 'Intro <1>',
        pages: [{ id: 'p1', title: 'Hi', html: '<p>Hi</p>' }],
      },
      {
        id: 'm2',
        title: 'Quiz one',
        pages: [
          {
            id: 'p2',
            title: 'Q1',
            html: '<p>Q</p>',
            questions: [question('q1', 1)],
          },
        ],
      },
      {
        id: 'm3',
        title: 'Quiz two',
        pages: [
          {
            id: 'p3',
            title: 'Q2',
            html: '<p>Q</p>',
            questions: [question('q2', 3)],
          },
        ],
      },
    ],
  };
  const sequenced = (
    mode: 'free' | 'ordered' | 'locked',
    base: CourseModel = threeModules
  ): CourseModel => ({ ...base, sequencing: { mode } });
  const scored: CourseModel = {
    ...threeModules,
    completion: { kind: 'passQuiz', minScorePercent: 75 },
  };
  const manifestOf = (courseModel: CourseModel): string =>
    buildScorm2004Manifest(courseModel);
  const count = (text: string, part: string): number =>
    text.split(part).length - 1;

  test('every mode and completion rule gives a manifest the schemas accept', async () => {
    for (const mode of ['free', 'ordered', 'locked'] as const) {
      for (const base of [threeModules, scored]) {
        expect(await validate(manifestOf(sequenced(mode, base)))).toEqual([]);
      }
    }
  });

  test('has one SCO per module, sharing one asset resource', () => {
    const manifest: string = manifestOf(sequenced('free'));
    expect(count(manifest, '<item ')).toBe(3);
    expect(count(manifest, 'adlcp:scormType="sco"')).toBe(3);
    expect(count(manifest, 'adlcp:scormType="asset"')).toBe(1);
    for (const entry of ['module-1.html', 'module-2.html', 'module-3.html']) {
      expect(manifest).toContain(`href="${entry}"`);
    }
    expect(manifest).not.toContain('href="index.html"');
    expect(manifest).toContain('<title>Intro &lt;1&gt;</title>');
    expect(count(manifest, '<dependency identifierref=')).toBe(3);
  });

  test('the modes set the control mode on the course', () => {
    expect(manifestOf(sequenced('free'))).toContain(
      '<imsss:controlMode choice="true" choiceExit="true" flow="true"/>'
    );
    expect(manifestOf(sequenced('locked'))).toContain(
      '<imsss:controlMode choice="true" choiceExit="true" flow="true"/>'
    );
    expect(manifestOf(sequenced('ordered'))).toContain(
      '<imsss:controlMode choice="false" choiceExit="true" flow="true"/>'
    );
  });

  test('only locked stops forward traversal, on every module but the last', () => {
    const lockedManifest: string = manifestOf(sequenced('locked'));
    expect(count(lockedManifest, 'action="stopForwardTraversal"')).toBe(2);
    expect(count(lockedManifest, 'condition="completed" operator="not"')).toBe(
      2
    );
    // A module nobody has opened yet blocks too, or it could be skipped.
    expect(
      count(lockedManifest, 'condition="activityProgressKnown" operator="not"')
    ).toBe(2);
    expect(count(lockedManifest, 'conditionCombination="any"')).toBe(2);
    // The last item carries no rule: it is where the learner ends up.
    const lastItem: string = lockedManifest.slice(
      lockedManifest.indexOf('<item identifier="ITEM-1_weird_id___more-3"')
    );
    expect(lastItem.split('</item>')[0]).not.toContain('sequencingRules');
    for (const mode of ['free', 'ordered'] as const) {
      expect(manifestOf(sequenced(mode))).not.toContain('stopForwardTraversal');
    }
  });

  test('a pass mark goes on the course, and module scores roll up by points', () => {
    const manifest: string = manifestOf(sequenced('free', scored));
    // 1 point and 3 points of 4 in total; the module without questions weighs nothing.
    expect(manifest).toContain('objectiveMeasureWeight="0"');
    expect(manifest).toContain('objectiveMeasureWeight="0.25"');
    expect(manifest).toContain('objectiveMeasureWeight="0.75"');
    expect(count(manifest, 'minNormalizedMeasure>0.75<')).toBe(1);
    const afterItems: string = manifest.slice(manifest.lastIndexOf('</item>'));
    expect(afterItems).toContain('minNormalizedMeasure>0.75<');
  });

  test('a view-all course has no pass mark and no weights', () => {
    const manifest: string = manifestOf(sequenced('free'));
    expect(manifest).not.toContain('minNormalizedMeasure');
    expect(manifest).not.toContain('objectiveMeasureWeight');
  });

  test('writes a page per module and no index.html, and lists every file', () => {
    const result = scorm2004Exporter.export(sequenced('locked', scored));
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.value.has('index.html')).toBe(false);
    const manifest: string = new TextDecoder().decode(
      result.value.get('imsmanifest.xml')
    );
    for (const name of result.value.keys()) {
      if (
        name !== 'imsmanifest.xml' &&
        !name.endsWith('.xsd') &&
        !name.endsWith('.dtd')
      ) {
        expect(manifest).toContain(`<file href="${name}"/>`);
      }
    }
    const decode = (name: string): string =>
      new TextDecoder().decode(result.value.get(name));
    // The module without questions finishes by viewing; the others by passing.
    expect(decode('module-1.html')).toContain('"completion":"viewAll"');
    expect(decode('module-2.html')).toContain('"completion":"passQuiz"');
    expect(decode('module-2.html')).toContain('"passPercent":75');
    expect(decode('module-3.html')).toContain('"completion":"passQuiz"');
    expect(decode('module-2.html')).toContain('data-action="exit"');
    expect(decode('module-2.html')).toContain('"runtimeApi":"scorm2004"');
    // Each page holds only its own module.
    expect(decode('module-2.html')).toContain('Q1');
    expect(decode('module-2.html')).not.toContain('Q2');
  });

  test('a course without sequencing is still one SCO', () => {
    const result = scorm2004Exporter.export(threeModules);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.has('index.html')).toBe(true);
      expect(result.value.has('module-1.html')).toBe(false);
    }
  });

  test('an invalid sequencing mode is refused with a clear error', () => {
    const result = scorm2004Exporter.export({
      ...threeModules,
      sequencing: { mode: 'random' as 'free' },
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.join('\n')).toContain('course.sequencing.mode');
    }
  });

  test('the check is real: a rule action the schema does not know is rejected', async () => {
    const broken: string = manifestOf(sequenced('locked')).replace(
      'stopForwardTraversal',
      'stopSideways'
    );
    expect((await validate(broken)).length).toBeGreaterThan(0);
  });
});
