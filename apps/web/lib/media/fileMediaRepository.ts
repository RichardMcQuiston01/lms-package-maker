import path from 'node:path';
import type { Result } from '@richardmcquiston01/lms-package-maker-model';
import {
  isSafeId,
  readJsonFile,
  serialized,
  writeJsonFile,
} from '../files/jsonFiles';
import type { MediaRecord, MediaRepository, NewMedia } from './types';

type MediaFileEntry = Omit<MediaRecord, 'createdAt'> & {
  readonly createdAt: string;
};

function isEntryList(value: unknown): value is MediaFileEntry[] {
  return Array.isArray(value);
}

/**
 * Stores the facts about a project's uploaded files in
 * `<directory>/media/<projectId>.json`. The bytes live in storage.
 */
export function createFileMediaRepository(
  directory: string,
  now: () => Date = (): Date => new Date()
): MediaRepository {
  const fileFor = (projectId: string): string =>
    path.join(directory, 'media', `${projectId}.json`);

  async function load(projectId: string): Promise<Result<MediaFileEntry[]>> {
    if (!isSafeId(projectId)) return { ok: true, value: [] };
    const read: Result<unknown | null> = await readJsonFile(fileFor(projectId));
    if (!read.ok) return read;
    if (read.value === null) return { ok: true, value: [] };
    if (!isEntryList(read.value)) {
      return {
        ok: false,
        errors: [
          `'${fileFor(projectId)}' is not a media list this app can read`,
        ],
      };
    }
    return { ok: true, value: read.value };
  }

  const toRecord = (entry: MediaFileEntry): MediaRecord => ({
    ...entry,
    createdAt: new Date(entry.createdAt),
  });

  return {
    async create(input: NewMedia): Promise<Result<MediaRecord>> {
      if (!isSafeId(input.projectId)) {
        return {
          ok: false,
          errors: [
            `'${input.projectId}' is not a usable project id, so the upload '${input.fileName}' was not recorded`,
          ],
        };
      }
      return serialized(
        fileFor(input.projectId),
        async (): Promise<Result<MediaRecord>> => {
          const entries: Result<MediaFileEntry[]> = await load(input.projectId);
          if (!entries.ok) return entries;
          const entry: MediaFileEntry = {
            ...input,
            createdAt: now().toISOString(),
          };
          const written: Result<null> = await writeJsonFile(
            fileFor(input.projectId),
            [...entries.value, entry]
          );
          return written.ok ? { ok: true, value: toRecord(entry) } : written;
        }
      );
    },

    async listByProject(
      projectId: string
    ): Promise<Result<readonly MediaRecord[]>> {
      const entries: Result<MediaFileEntry[]> = await load(projectId);
      if (!entries.ok) return entries;
      return {
        ok: true,
        value: entries.value
          .map(toRecord)
          .sort(
            (a: MediaRecord, b: MediaRecord): number =>
              b.createdAt.getTime() - a.createdAt.getTime()
          ),
      };
    },

    async get(
      projectId: string,
      mediaId: string
    ): Promise<Result<MediaRecord | null>> {
      const entries: Result<MediaFileEntry[]> = await load(projectId);
      if (!entries.ok) return entries;
      const found: MediaFileEntry | undefined = entries.value.find(
        (entry: MediaFileEntry): boolean => entry.id === mediaId
      );
      return { ok: true, value: found === undefined ? null : toRecord(found) };
    },

    async getMany(
      projectId: string,
      mediaIds: readonly string[]
    ): Promise<Result<readonly MediaRecord[]>> {
      const entries: Result<MediaFileEntry[]> = await load(projectId);
      if (!entries.ok) return entries;
      return {
        ok: true,
        value: entries.value
          .filter((entry: MediaFileEntry): boolean =>
            mediaIds.includes(entry.id)
          )
          .map(toRecord),
      };
    },

    async delete(projectId: string, mediaId: string): Promise<Result<null>> {
      if (!isSafeId(projectId)) return { ok: true, value: null };
      return serialized(fileFor(projectId), async (): Promise<Result<null>> => {
        const entries: Result<MediaFileEntry[]> = await load(projectId);
        if (!entries.ok) return entries;
        return writeJsonFile(
          fileFor(projectId),
          entries.value.filter(
            (entry: MediaFileEntry): boolean => entry.id !== mediaId
          )
        );
      });
    },
  };
}
