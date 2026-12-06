import {
  mkdir,
  readFile,
  readdir,
  rename,
  unlink,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import type { Result } from '@richardmcquiston01/lms-package-maker-model';

/**
 * Ids end up in file names, so only the characters our own ids use are
 * allowed. Anything else (such as `..` or a slash from a forged URL) is
 * treated as an id that does not exist.
 */
const SAFE_ID: RegExp = /^[A-Za-z0-9_-]{1,100}$/;

export function isSafeId(value: string): boolean {
  return SAFE_ID.test(value);
}

function describeCause(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

/** One queue per file path, so two writes to the same file never interleave. */
const queues: Map<string, Promise<unknown>> = new Map<
  string,
  Promise<unknown>
>();

/** Runs `work` after every earlier piece of work on `key` has finished. */
export function serialized<TValue>(
  key: string,
  work: () => Promise<TValue>
): Promise<TValue> {
  const previous: Promise<unknown> = queues.get(key) ?? Promise.resolve();
  const next: Promise<TValue> = previous.then(work, work);
  queues.set(
    key,
    next.catch((): void => undefined)
  );
  return next;
}

/** Reads a JSON file; `null` when it does not exist. */
export async function readJsonFile(
  filePath: string
): Promise<Result<unknown | null>> {
  let text: string;
  try {
    text = await readFile(filePath, 'utf8');
  } catch (cause: unknown) {
    if ((cause as NodeJS.ErrnoException).code === 'ENOENT') {
      return { ok: true, value: null };
    }
    return {
      ok: false,
      errors: [`could not read '${filePath}': ${describeCause(cause)}`],
    };
  }
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch (cause: unknown) {
    return {
      ok: false,
      errors: [
        `'${filePath}' is not valid JSON, so it was left untouched: ${describeCause(cause)}`,
      ],
    };
  }
}

/**
 * Writes a JSON file so a crash or power cut never leaves half a file: the
 * data goes to a temporary file first and is then renamed over the target.
 */
export async function writeJsonFile(
  filePath: string,
  value: unknown
): Promise<Result<null>> {
  const temporaryPath = `${filePath}.${process.pid}.${crypto.randomUUID()}.tmp`;
  try {
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(temporaryPath, JSON.stringify(value, null, 2), 'utf8');
    await rename(temporaryPath, filePath);
    return { ok: true, value: null };
  } catch (cause: unknown) {
    await unlink(temporaryPath).catch((): void => undefined);
    return {
      ok: false,
      errors: [`could not write '${filePath}': ${describeCause(cause)}`],
    };
  }
}

/** The names of the `.json` files in a directory; empty when it does not exist. */
export async function listJsonFiles(
  directory: string
): Promise<Result<readonly string[]>> {
  try {
    const names: string[] = await readdir(directory);
    return {
      ok: true,
      value: names.filter((name: string): boolean => name.endsWith('.json')),
    };
  } catch (cause: unknown) {
    if ((cause as NodeJS.ErrnoException).code === 'ENOENT') {
      return { ok: true, value: [] };
    }
    return {
      ok: false,
      errors: [`could not list '${directory}': ${describeCause(cause)}`],
    };
  }
}
