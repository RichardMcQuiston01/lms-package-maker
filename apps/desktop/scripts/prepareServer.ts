import { existsSync } from 'node:fs';
import { cp, lstat, mkdir, readdir, realpath, rm } from 'node:fs/promises';
import path from 'node:path';

const desktopDirectory: string = path.resolve(import.meta.dir, '..');
const webDirectory: string = path.resolve(desktopDirectory, '../web');
const standalone: string = path.join(webDirectory, '.next', 'standalone');
const statics: string = path.join(webDirectory, '.next', 'static');
const target: string = path.join(desktopDirectory, 'build', 'server');

if (!existsSync(path.join(standalone, 'apps', 'web', 'server.js'))) {
  throw new Error(
    `the web app has not been built: ${path.join(standalone, 'apps', 'web', 'server.js')} is missing. Run 'bun run build:web' from the repository root first.`
  );
}
await rm(target, { recursive: true, force: true });
// dereference: a workspace install links packages; the copy must hold real files.
const skipped: string[] = [];
await copyTree(standalone, target, skipped);
await cp(statics, path.join(target, 'apps', 'web', '.next', 'static'), {
  recursive: true,
  dereference: true,
});
await hoistPackages(target);
for (const required of ['next', 'react', 'styled-jsx', '@prisma/client']) {
  if (
    !existsSync(path.join(target, 'node_modules', required, 'package.json'))
  ) {
    throw new Error(
      `${required} is missing from ${path.join(target, 'node_modules')}. Links that could not be copied: ${skipped.join('; ') || 'none'}`
    );
  }
}
if (skipped.length > 0) {
  console.warn(
    `skipped ${skipped.length} unreadable link(s): ${skipped.join('; ')}`
  );
}
console.log(`web app copied to ${target}`);

/**
 * Bun's isolated install keeps every package in node_modules/.bun/<name>@<version>/node_modules
 * and links siblings together. Once the links are dereferenced a package no longer finds its
 * dependencies, so flatten the store into one ordinary node_modules directory (first version wins)
 * and drop the per-app copies that would shadow it.
 */
async function hoistPackages(root: string): Promise<void> {
  const modules: string = path.join(root, 'node_modules');
  const store: string = path.join(modules, '.bun');
  if (!existsSync(store)) {
    return;
  }
  for (const entry of await readdir(store)) {
    const nested: string = path.join(store, entry, 'node_modules');
    if (!existsSync(nested)) {
      continue;
    }
    for (const name of await readdir(nested)) {
      const sources: string[] = name.startsWith('@')
        ? (await readdir(path.join(nested, name))).map((child: string) =>
            path.join(name, child)
          )
        : [name];
      for (const source of sources) {
        const destination: string = path.join(modules, source);
        if (!existsSync(destination)) {
          await cp(path.join(nested, source), destination, { recursive: true });
        }
      }
    }
  }
  await rm(store, { recursive: true, force: true });
  const appModules: string = path.join(root, 'apps', 'web', 'node_modules');
  for (const name of await readdir(appModules)) {
    if (name !== '@richardmcquiston01') {
      await rm(path.join(appModules, name), { recursive: true, force: true });
    }
  }
}

/** Copies a tree, following links. A link that cannot be read is recorded and skipped. */
async function copyTree(
  source: string,
  destination: string,
  skipped: string[]
): Promise<void> {
  let resolved: string = source;
  try {
    if ((await lstat(source)).isSymbolicLink()) {
      resolved = await realpath(source);
    }
  } catch (error: unknown) {
    skipped.push(
      `${source} (${error instanceof Error ? error.message : String(error)})`
    );
    return;
  }
  let isDirectory: boolean;
  try {
    isDirectory = (await lstat(resolved)).isDirectory();
  } catch (error: unknown) {
    skipped.push(
      `${source} (${error instanceof Error ? error.message : String(error)})`
    );
    return;
  }
  if (!isDirectory) {
    await cp(resolved, destination);
    return;
  }
  await mkdir(destination, { recursive: true });
  for (const name of await readdir(resolved)) {
    await copyTree(
      path.join(resolved, name),
      path.join(destination, name),
      skipped
    );
  }
}
