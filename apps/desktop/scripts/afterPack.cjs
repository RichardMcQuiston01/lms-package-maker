// electron-builder never copies node_modules folders into extraResources, whatever the filter
// says, so the web server's dependencies are copied in here once the package is assembled.
const { cpSync, existsSync } = require('node:fs');
const path = require('node:path');

/** @param {{ appOutDir: string }} context */
exports.default = async function afterPack(context) {
  const source = path.join(__dirname, '..', 'build', 'server');
  const target = path.join(context.appOutDir, 'resources', 'server');
  if (!existsSync(path.join(source, 'node_modules'))) {
    throw new Error(
      `${source}/node_modules is missing; run 'bun run prepare-server' first.`
    );
  }
  // Both the top-level folder and the one inside apps/web (workspace packages) are needed.
  for (const relative of [
    'node_modules',
    path.join('apps', 'web', 'node_modules'),
  ]) {
    const from = path.join(source, relative);
    if (existsSync(from)) {
      cpSync(from, path.join(target, relative), { recursive: true });
    }
  }
};
