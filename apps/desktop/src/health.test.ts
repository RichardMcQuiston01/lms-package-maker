import { describe, expect, test } from 'bun:test';
import { waitForServer } from './health';

function clock(): { now: () => number; sleep: (ms: number) => Promise<void> } {
  let time = 0;
  return {
    now: (): number => time,
    sleep: async (ms: number): Promise<void> => {
      time += ms;
    },
  };
}

describe('waitForServer', () => {
  test('succeeds once the health check answers', async () => {
    const { now, sleep } = clock();
    let calls = 0;
    const result = await waitForServer('http://x', {
      timeoutMs: 10_000,
      intervalMs: 100,
      hasExited: () => false,
      now,
      sleep,
      fetchUrl: async (url) => {
        calls += 1;
        expect(url).toBe('http://x/api/health');
        if (calls < 3) throw new Error('refused');
        return { ok: true };
      },
    });
    expect(result.ok).toBe(true);
    expect(calls).toBe(3);
  });

  test('keeps trying while the server answers with an error', async () => {
    const { now, sleep } = clock();
    let calls = 0;
    const result = await waitForServer('http://x', {
      timeoutMs: 10_000,
      intervalMs: 100,
      hasExited: () => false,
      now,
      sleep,
      fetchUrl: async () => ({ ok: ++calls > 2 }),
    });
    expect(result.ok).toBe(true);
  });

  test('gives up with a message naming the address and the time', async () => {
    const { now, sleep } = clock();
    const result = await waitForServer('http://x', {
      timeoutMs: 2_000,
      intervalMs: 500,
      hasExited: () => false,
      now,
      sleep,
      fetchUrl: async () => {
        throw new Error('refused');
      },
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.join(' ')).toContain(
        'http://x/api/health within 2 seconds'
      );
    }
  });

  test('stops at once when the server has already exited', async () => {
    const { now, sleep } = clock();
    let calls = 0;
    const result = await waitForServer('http://x', {
      timeoutMs: 10_000,
      intervalMs: 100,
      hasExited: () => true,
      now,
      sleep,
      fetchUrl: async () => {
        calls += 1;
        return { ok: true };
      },
    });
    expect(result.ok).toBe(false);
    expect(calls).toBe(0);
    if (!result.ok) expect(result.errors.join(' ')).toContain('stopped');
  });
});
