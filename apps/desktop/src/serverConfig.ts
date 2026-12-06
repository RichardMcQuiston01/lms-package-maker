export interface ServerSettings {
  readonly port: number;
  readonly dataDirectory: string;
  /** Signs the short-lived preview links; random for each launch. */
  readonly authSecret: string;
  /** The author's name shown in the app. */
  readonly authorName: string;
}

export type Environment = Readonly<Record<string, string | undefined>>;

/**
 * The environment of the web server the desktop app starts. It runs as plain
 * Node (Electron's own), on this computer only, with courses as files and one
 * trusted person: no database and no sign-in.
 */
export function buildServerEnvironment(
  settings: ServerSettings,
  inherited: Environment
): Record<string, string> {
  const environment: Record<string, string> = {};
  for (const [name, value] of Object.entries(inherited)) {
    // A stray database setting must not turn the database back on.
    if (
      value !== undefined &&
      name !== 'DATABASE_URL' &&
      name !== 'NODE_OPTIONS'
    ) {
      environment[name] = value;
    }
  }
  return {
    ...environment,
    ELECTRON_RUN_AS_NODE: '1',
    NODE_ENV: 'production',
    NEXT_TELEMETRY_DISABLED: '1',
    HOSTNAME: '127.0.0.1',
    PORT: String(settings.port),
    LMS_STORAGE: 'files',
    LMS_DATA_DIR: settings.dataDirectory,
    AUTH_SECRET: settings.authSecret,
    IDENTITY_PROVIDER: 'single-user',
    IDENTITY_SINGLE_USER_ACKNOWLEDGED: 'true',
    SINGLE_USER_NAME: settings.authorName,
    LMS_ALLOWED_HOSTS: `127.0.0.1:${settings.port},localhost:${settings.port}`,
  };
}
