import type { Result } from '@richardmcquiston01/lms-package-maker-model';

export interface WaitOptions {
  readonly timeoutMs: number;
  readonly intervalMs: number;
  /** Reports that the server process has already stopped, so waiting is pointless. */
  readonly hasExited: () => boolean;
  readonly fetchUrl?: (url: string) => Promise<{ readonly ok: boolean }>;
  readonly sleep?: (ms: number) => Promise<void>;
  readonly now?: () => number;
}

/** Waits until `<baseUrl>/api/health` answers, the server exits, or time runs out. */
export async function waitForServer(
  baseUrl: string,
  options: WaitOptions
): Promise<Result<null>> {
  const fetchUrl = options.fetchUrl ?? ((url: string) => fetch(url));
  const sleep =
    options.sleep ??
    ((ms: number): Promise<void> =>
      new Promise<void>((resolve): void => void setTimeout(resolve, ms)));
  const now: () => number = options.now ?? Date.now;
  const deadline: number = now() + options.timeoutMs;
  while (now() < deadline) {
    if (options.hasExited()) {
      return {
        ok: false,
        errors: ['the app server stopped before it was ready to answer'],
      };
    }
    try {
      if ((await fetchUrl(`${baseUrl}/api/health`)).ok) {
        return { ok: true, value: null };
      }
    } catch {
      // not listening yet
    }
    await sleep(options.intervalMs);
  }
  return {
    ok: false,
    errors: [
      `the app server did not answer ${baseUrl}/api/health within ${Math.round(options.timeoutMs / 1000)} seconds`,
    ],
  };
}
