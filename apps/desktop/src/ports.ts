import net from 'node:net';
import type { Result } from '@richardmcquiston01/lms-package-maker-model';

/** A free TCP port on this computer's loopback address. */
export function findFreePort(): Promise<Result<number>> {
  return new Promise<Result<number>>((resolve): void => {
    const probe: net.Server = net.createServer();
    probe.once('error', (cause: Error): void =>
      resolve({
        ok: false,
        errors: [
          `could not find a free port to run the app on: ${cause.message}`,
        ],
      })
    );
    probe.listen(0, '127.0.0.1', (): void => {
      const address: net.AddressInfo | string | null = probe.address();
      const port: number =
        typeof address === 'object' && address !== null ? address.port : 0;
      probe.close((): void =>
        resolve(
          port > 0
            ? { ok: true, value: port }
            : { ok: false, errors: ['the system gave no port number'] }
        )
      );
    });
  });
}
