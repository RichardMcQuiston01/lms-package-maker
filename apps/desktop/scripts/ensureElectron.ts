import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

// Bun does not run Electron's install step, so the program itself is fetched
// the first time the desktop app is started from source.
const require: NodeRequire = createRequire(import.meta.url);
const electronDirectory: string = path.dirname(
  require.resolve('electron/package.json')
);
if (!existsSync(path.join(electronDirectory, 'dist'))) {
  console.log('downloading the Electron program (first run only)...');
  const result = spawnSync(
    'node',
    [path.join(electronDirectory, 'install.js')],
    {
      stdio: 'inherit',
    }
  );
  if (result.status !== 0) {
    throw new Error(
      `could not download Electron (exit code ${result.status ?? 'none'}); check the network connection and run again`
    );
  }
}
