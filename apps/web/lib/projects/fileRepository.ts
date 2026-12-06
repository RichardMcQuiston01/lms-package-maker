import path from 'node:path';
import {
  validateCourseModel,
  type CourseModel,
  type Result,
} from '@richardmcquiston01/lms-package-maker-model';
import {
  isSafeId,
  listJsonFiles,
  readJsonFile,
  serialized,
  writeJsonFile,
} from '../files/jsonFiles';
import type {
  ExportRecord,
  NewExport,
  ProjectRecord,
  ProjectRepository,
  ProjectSummary,
} from './types';

/** What is saved in `projects/<id>.json`; dates are ISO strings. */
interface ProjectFile {
  readonly ownerId: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly course: unknown;
  readonly exports: readonly (Omit<ExportRecord, 'createdAt'> & {
    readonly createdAt: string;
  })[];
}

function isProjectFile(value: unknown): value is ProjectFile {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record['ownerId'] === 'string' &&
    typeof record['createdAt'] === 'string' &&
    typeof record['updatedAt'] === 'string' &&
    Array.isArray(record['exports'])
  );
}

function toRecord(id: string, file: ProjectFile): Result<ProjectRecord> {
  const course: Result<CourseModel> = validateCourseModel(file.course);
  if (!course.ok) {
    return {
      ok: false,
      errors: [
        `project '${id}' holds a course that is no longer valid: ${course.errors.join('; ')}`,
      ],
    };
  }
  return {
    ok: true,
    value: {
      id,
      name: course.value.title,
      description: course.value.description,
      course: course.value,
      createdAt: new Date(file.createdAt),
      updatedAt: new Date(file.updatedAt),
    },
  };
}

/**
 * Stores each project as one JSON file in `<directory>/projects`. For people
 * running the app on their own computer: no database, and the courses are
 * plain files that are easy to back up or copy.
 */
export function createFileRepository(
  directory: string,
  now: () => Date = (): Date => new Date()
): ProjectRepository {
  const projectsDirectory: string = path.join(directory, 'projects');
  const fileFor = (id: string): string =>
    path.join(projectsDirectory, `${id}.json`);

  /** The saved file of a project this owner may see; null when there is none. */
  async function load(
    id: string,
    ownerId: string
  ): Promise<Result<ProjectFile | null>> {
    if (!isSafeId(id)) return { ok: true, value: null };
    const read: Result<unknown | null> = await readJsonFile(fileFor(id));
    if (!read.ok) return read;
    if (read.value === null) return { ok: true, value: null };
    if (!isProjectFile(read.value)) {
      return {
        ok: false,
        errors: [`'${fileFor(id)}' is not a project file this app can read`],
      };
    }
    return {
      ok: true,
      value: read.value.ownerId === ownerId ? read.value : null,
    };
  }

  return {
    async list(ownerId: string): Promise<Result<readonly ProjectSummary[]>> {
      const names: Result<readonly string[]> =
        await listJsonFiles(projectsDirectory);
      if (!names.ok) return names;
      const summaries: ProjectSummary[] = [];
      for (const name of names.value) {
        const id: string = name.slice(0, -'.json'.length);
        const file: Result<ProjectFile | null> = await load(id, ownerId);
        // One damaged file must not hide the rest of the library; `get`
        // still reports it by name when someone opens that project.
        if (!file.ok || file.value === null) continue;
        const record: Result<ProjectRecord> = toRecord(id, file.value);
        if (!record.ok) continue;
        summaries.push({
          id,
          name: record.value.name,
          description: record.value.description,
          updatedAt: record.value.updatedAt,
        });
      }
      summaries.sort(
        (a: ProjectSummary, b: ProjectSummary): number =>
          b.updatedAt.getTime() - a.updatedAt.getTime()
      );
      return { ok: true, value: summaries };
    },

    async get(
      id: string,
      ownerId: string
    ): Promise<Result<ProjectRecord | null>> {
      const file: Result<ProjectFile | null> = await load(id, ownerId);
      if (!file.ok) return file;
      if (file.value === null) return { ok: true, value: null };
      return toRecord(id, file.value);
    },

    async create(
      id: string,
      ownerId: string,
      course: CourseModel
    ): Promise<Result<ProjectRecord>> {
      if (!isSafeId(id)) {
        return {
          ok: false,
          errors: [
            `'${id}' is not a usable project id (letters, digits, - and _ only)`,
          ],
        };
      }
      return serialized(
        fileFor(id),
        async (): Promise<Result<ProjectRecord>> => {
          const existing: Result<unknown | null> = await readJsonFile(
            fileFor(id)
          );
          if (!existing.ok) return existing;
          if (existing.value !== null) {
            return { ok: false, errors: [`project '${id}' already exists`] };
          }
          const stamp: string = now().toISOString();
          const file: ProjectFile = {
            ownerId,
            createdAt: stamp,
            updatedAt: stamp,
            course,
            exports: [],
          };
          const written: Result<null> = await writeJsonFile(fileFor(id), file);
          if (!written.ok) return written;
          return toRecord(id, file);
        }
      );
    },

    async update(
      id: string,
      ownerId: string,
      course: CourseModel
    ): Promise<Result<ProjectRecord | null>> {
      if (!isSafeId(id)) return { ok: true, value: null };
      return serialized(
        fileFor(id),
        async (): Promise<Result<ProjectRecord | null>> => {
          const existing: Result<ProjectFile | null> = await load(id, ownerId);
          if (!existing.ok) return existing;
          if (existing.value === null) return { ok: true, value: null };
          const file: ProjectFile = {
            ...existing.value,
            updatedAt: now().toISOString(),
            course,
          };
          const written: Result<null> = await writeJsonFile(fileFor(id), file);
          if (!written.ok) return written;
          return toRecord(id, file);
        }
      );
    },

    async recordExport(input: NewExport): Promise<Result<ExportRecord>> {
      if (!isSafeId(input.projectId)) {
        return {
          ok: false,
          errors: [
            `project '${input.projectId}' does not exist, so its export was not recorded`,
          ],
        };
      }
      return serialized(
        fileFor(input.projectId),
        async (): Promise<Result<ExportRecord>> => {
          const read: Result<unknown | null> = await readJsonFile(
            fileFor(input.projectId)
          );
          if (!read.ok) return read;
          if (read.value === null || !isProjectFile(read.value)) {
            return {
              ok: false,
              errors: [
                `project '${input.projectId}' does not exist, so its export was not recorded`,
              ],
            };
          }
          const record: ExportRecord = { ...input, createdAt: now() };
          const written: Result<null> = await writeJsonFile(
            fileFor(input.projectId),
            {
              ...read.value,
              exports: [
                ...read.value.exports,
                { ...record, createdAt: record.createdAt.toISOString() },
              ],
            }
          );
          return written.ok ? { ok: true, value: record } : written;
        }
      );
    },

    async listExports(
      projectId: string
    ): Promise<Result<readonly ExportRecord[]>> {
      if (!isSafeId(projectId)) return { ok: true, value: [] };
      const read: Result<unknown | null> = await readJsonFile(
        fileFor(projectId)
      );
      if (!read.ok) return read;
      if (read.value === null || !isProjectFile(read.value)) {
        return { ok: true, value: [] };
      }
      return {
        ok: true,
        value: read.value.exports.map((entry): ExportRecord => ({
          ...entry,
          createdAt: new Date(entry.createdAt),
        })),
      };
    },
  };
}
