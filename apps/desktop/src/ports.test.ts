import { expect, test } from 'bun:test';
import net from 'node:net';
import { findFreePort } from './ports';

test('finds a port that can then be listened on', async () => {
  const found = await findFreePort();
  expect(found.ok).toBe(true);
  if (!found.ok) return;
  expect(found.value).toBeGreaterThan(1023);
  await new Promise<void>((resolve, reject): void => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(found.value, '127.0.0.1', (): void => {
      server.close((): void => resolve());
    });
  });
});
