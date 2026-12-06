import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createFileMediaRepository } from './fileMediaRepository';
import type { NewMedia } from './types';

const media = (id: string, projectId = 'p1'): NewMedia => ({
  id,
  projectId,
  fileName: `${id}.png`,
  contentType: 'image/png',
  byteSize: 4,
  sha256: 'abc',
  storageKey: `media/${id}`,
});

let directory: string;
beforeEach(async (): Promise<void> => {
  directory = await mkdtemp(path.join(os.tmpdir(), 'lpm-media-'));
});
afterEach(async (): Promise<void> => {
  await rm(directory, { recursive: true, force: true });
});

describe('file media repository', () => {
  test('records, lists newest first, gets and deletes', async () => {
    let tick = 0;
    const repository = createFileMediaRepository(
      directory,
      (): Date => new Date(Date.UTC(2026, 0, 1, 0, 0, (tick += 1)))
    );
    await repository.create(media('a'));
    await repository.create(media('b'));
    const listed = await repository.listByProject('p1');
    expect(listed.ok && listed.value.map((entry) => entry.id)).toEqual([
      'b',
      'a',
    ]);
    const one = await repository.get('p1', 'a');
    expect(one.ok && one.value?.fileName).toBe('a.png');
    expect(one.ok && one.value?.createdAt).toBeInstanceOf(Date);
    const removed = await repository.delete('p1', 'a');
    expect(removed.ok).toBe(true);
    const after = await repository.listByProject('p1');
    expect(after.ok && after.value.map((entry) => entry.id)).toEqual(['b']);
  });

  test('keeps projects apart and returns only files that exist', async () => {
    const repository = createFileMediaRepository(directory);
    await repository.create(media('a', 'p1'));
    await repository.create(media('b', 'p2'));
    const other = await repository.get('p1', 'b');
    expect(other.ok && other.value).toBeNull();
    const many = await repository.getMany('p1', ['a', 'b', 'zzz']);
    expect(many.ok && many.value.map((entry) => entry.id)).toEqual(['a']);
  });

  test('a project id that could leave the folder has no media and cannot be written', async () => {
    const repository = createFileMediaRepository(directory);
    const created = await repository.create(media('a', '../escape'));
    expect(created.ok).toBe(false);
    const listed = await repository.listByProject('../escape');
    expect(listed.ok && listed.value).toEqual([]);
  });
});
