import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { CourseModel } from '@richardmcquiston01/lms-package-maker-model';
import { createFileRepository } from './fileRepository';

const course = (title: string): CourseModel => ({
  modelVersion: 1,
  id: 'c',
  title,
  description: 'd',
  language: 'en',
  completion: { kind: 'viewAll' },
  modules: [
    { id: 'm', title: 'M', pages: [{ id: 'p', title: 'P', html: '<p>x</p>' }] },
  ],
});

const OWNER = 'owner-1';
const STRANGER = 'owner-2';
let directory: string;

beforeEach(async (): Promise<void> => {
  directory = await mkdtemp(path.join(os.tmpdir(), 'lpm-files-'));
});
afterEach(async (): Promise<void> => {
  await rm(directory, { recursive: true, force: true });
});

describe('file project repository', () => {
  test('creates, reads, updates and lists a project', async () => {
    let tick = 0;
    const repository = createFileRepository(
      directory,
      (): Date => new Date(Date.UTC(2026, 0, 1, 0, 0, (tick += 1)))
    );
    const created = await repository.create('p1', OWNER, course('First'));
    expect(created.ok).toBe(true);

    const read = await repository.get('p1', OWNER);
    expect(read.ok && read.value?.course.title).toBe('First');
    expect(read.ok && read.value?.createdAt).toBeInstanceOf(Date);

    const updated = await repository.update('p1', OWNER, course('Second'));
    expect(updated.ok && updated.value?.name).toBe('Second');
    expect(updated.ok && updated.value?.updatedAt.getTime()).toBeGreaterThan(
      created.ok ? created.value.updatedAt.getTime() : Infinity
    );

    await repository.create('p2', OWNER, course('Newer'));
    const listed = await repository.list(OWNER);
    expect(listed.ok && listed.value.map((item) => item.id)).toEqual([
      'p2',
      'p1',
    ]);
  });

  test('survives a restart: a new repository on the same folder sees the data', async () => {
    await createFileRepository(directory).create('p1', OWNER, course('Kept'));
    const reopened = await createFileRepository(directory).get('p1', OWNER);
    expect(reopened.ok && reopened.value?.course.title).toBe('Kept');
  });

  test("hides other people's projects and refuses to update them", async () => {
    const repository = createFileRepository(directory);
    await repository.create('p1', OWNER, course('Mine'));
    const stolen = await repository.get('p1', STRANGER);
    expect(stolen.ok && stolen.value).toBeNull();
    const changed = await repository.update('p1', STRANGER, course('Taken'));
    expect(changed.ok && changed.value).toBeNull();
    const list = await repository.list(STRANGER);
    expect(list.ok && list.value).toEqual([]);
    const still = await repository.get('p1', OWNER);
    expect(still.ok && still.value?.course.title).toBe('Mine');
  });

  test('refuses a duplicate id', async () => {
    const repository = createFileRepository(directory);
    await repository.create('p1', OWNER, course('A'));
    const again = await repository.create('p1', OWNER, course('B'));
    expect(again.ok).toBe(false);
    if (!again.ok)
      expect(again.errors.join(' ')).toContain("project 'p1' already exists");
  });

  test('ids that could leave the data folder are treated as missing', async () => {
    const repository = createFileRepository(directory);
    for (const id of ['../secret', 'a/b', '..', 'a\\b', '']) {
      const read = await repository.get(id, OWNER);
      expect(read.ok && read.value).toBeNull();
      const created = await repository.create(id, OWNER, course('X'));
      expect(created.ok).toBe(false);
    }
    expect(await readdir(directory)).toEqual([]);
  });

  test('records and lists exports, and refuses one for a missing project', async () => {
    const repository = createFileRepository(directory);
    await repository.create('p1', OWNER, course('A'));
    const recorded = await repository.recordExport({
      id: 'e1',
      projectId: 'p1',
      standard: 'scorm12',
      storageKey: 'exports/e1.zip',
      byteSize: 10,
    });
    expect(recorded.ok).toBe(true);
    const listed = await repository.listExports('p1');
    expect(listed.ok && listed.value.map((entry) => entry.standard)).toEqual([
      'scorm12',
    ]);
    const missing = await repository.recordExport({
      id: 'e2',
      projectId: 'nope',
      standard: 'html5',
      storageKey: 'k',
      byteSize: 1,
    });
    expect(missing.ok).toBe(false);
  });

  test('a damaged file is reported by name on get, and skipped in the list', async () => {
    const repository = createFileRepository(directory);
    await repository.create('good', OWNER, course('Good'));
    await writeFile(path.join(directory, 'projects', 'bad.json'), '{ not json');
    const read = await repository.get('bad', OWNER);
    expect(read.ok).toBe(false);
    if (!read.ok) expect(read.errors.join(' ')).toContain('bad.json');
    const listed = await repository.list(OWNER);
    expect(listed.ok && listed.value.map((item) => item.id)).toEqual(['good']);
  });

  test('concurrent updates never corrupt the file', async () => {
    const repository = createFileRepository(directory);
    await repository.create('p1', OWNER, course('0'));
    await Promise.all(
      Array.from({ length: 25 }, (_, index) =>
        repository.update('p1', OWNER, course(String(index + 1)))
      )
    );
    const read = await repository.get('p1', OWNER);
    expect(read.ok).toBe(true);
    expect(read.ok && read.value?.course.title).toBe('25');
    const leftovers = (await readdir(path.join(directory, 'projects'))).filter(
      (name) => name.endsWith('.tmp')
    );
    expect(leftovers).toEqual([]);
  });
});
