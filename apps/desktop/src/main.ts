import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { app, BrowserWindow, dialog, session, shell } from 'electron';
import { waitForServer } from './health.js';
import { isAppUrl, isOpenableExternally } from './navigation.js';
import { findFreePort } from './ports.js';
import { buildServerEnvironment } from './serverConfig.js';
import { startServer, type RunningServer } from './serverProcess.js';

const START_TIMEOUT_MS = 60_000;

let server: RunningServer | null = null;
let mainWindow: BrowserWindow | null = null;
let appOrigin = '';

/** Where the built web app is: next to the program once installed, in `build/` when run from source. */
function serverEntryPath(): string {
  const root: string = app.isPackaged
    ? path.join(process.resourcesPath, 'server')
    : path.join(app.getAppPath(), 'build', 'server');
  return path.join(root, 'apps', 'web', 'server.js');
}

function authorName(): string {
  try {
    return os.userInfo().username;
  } catch {
    return 'Author';
  }
}

function fail(title: string, message: string): never {
  dialog.showErrorBox(title, message);
  app.exit(1);
  throw new Error(`${title}: ${message}`);
}

/** Keeps the window on the app and sends other web addresses to the real browser. */
function guardNavigation(contents: Electron.WebContents): void {
  contents.setWindowOpenHandler(({ url }): { action: 'deny' } => {
    if (isOpenableExternally(url) && !isAppUrl(url, appOrigin)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });
  contents.on('will-navigate', (event, url): void => {
    if (isAppUrl(url, appOrigin)) return;
    event.preventDefault();
    if (isOpenableExternally(url)) void shell.openExternal(url);
  });
  contents.on('will-attach-webview', (event): void => event.preventDefault());
}

async function start(): Promise<void> {
  const entry: string = serverEntryPath();
  if (!existsSync(entry)) {
    fail(
      'LMS Package Maker could not start',
      `The app server is missing: ${entry}\n\nWhen running from source, build it first with: bun run desktop:prepare`
    );
  }
  const port = await findFreePort();
  if (!port.ok)
    fail('LMS Package Maker could not start', port.errors.join(' '));
  const dataDirectory: string = path.join(app.getPath('userData'), 'data');
  await mkdir(dataDirectory, { recursive: true });

  appOrigin = `http://127.0.0.1:${port.value}`;
  const running: RunningServer = startServer(
    process.execPath,
    entry,
    buildServerEnvironment(
      {
        port: port.value,
        dataDirectory,
        authSecret: randomBytes(48).toString('base64'),
        authorName: authorName(),
      },
      process.env
    )
  );
  server = running;
  running.onUnexpectedExit((exitCode: number | null): void => {
    dialog.showErrorBox(
      'LMS Package Maker stopped',
      `The app server stopped unexpectedly (exit code ${exitCode ?? 'unknown'}). Your courses are saved in:\n${dataDirectory}\n\n${running.recentOutput()}`
    );
    app.exit(1);
  });

  const ready = await waitForServer(appOrigin, {
    timeoutMs: START_TIMEOUT_MS,
    intervalMs: 250,
    hasExited: running.hasExited,
  });
  if (!ready.ok) {
    running.stop();
    fail(
      'LMS Package Maker could not start',
      `${ready.errors.join(' ')}\n\n${running.recentOutput()}`
    );
  }

  session.defaultSession.setPermissionRequestHandler(
    (_contents, _permission, callback): void => callback(false)
  );
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    show: false,
    title: 'LMS Package Maker',
    icon: path.join(app.getAppPath(), 'build-resources', 'icon.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  mainWindow.once('ready-to-show', (): void => mainWindow?.show());
  mainWindow.on('closed', (): void => {
    mainWindow = null;
  });
  await mainWindow.loadURL(`${appOrigin}/`);
}

if (!app.requestSingleInstanceLock()) {
  // Another copy is already running; it will bring its own window forward.
  app.quit();
} else {
  app.on('second-instance', (): void => {
    if (mainWindow === null) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });
  app.on('web-contents-created', (_event, contents): void =>
    guardNavigation(contents)
  );
  app.on('window-all-closed', (): void => app.quit());
  app.on('before-quit', (): void => server?.stop());
  app
    .whenReady()
    .then(start)
    .catch((cause: unknown): void => {
      const reason: string =
        cause instanceof Error ? cause.message : String(cause);
      dialog.showErrorBox('LMS Package Maker could not start', reason);
      app.exit(1);
    });
}
