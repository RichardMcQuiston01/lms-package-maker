import { spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';

/** The web server running as a child process, with what it has printed so far. */
export interface RunningServer {
  hasExited(): boolean;
  /** The last part of what the server wrote, for error messages. */
  recentOutput(): string;
  stop(): void;
  /** Called once if the server stops without being asked to. */
  onUnexpectedExit(handler: (exitCode: number | null) => void): void;
}

const MAX_OUTPUT_CHARACTERS = 4_000;

/**
 * Starts the Next standalone server with `executable` (Electron's own binary
 * acting as plain Node, which `ELECTRON_RUN_AS_NODE` in `environment` selects).
 */
export function startServer(
  executable: string,
  serverEntry: string,
  environment: Readonly<Record<string, string>>
): RunningServer {
  const child: ChildProcess = spawn(executable, [serverEntry], {
    cwd: path.dirname(serverEntry),
    env: { ...environment },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  let output = '';
  let exited = false;
  let stopping = false;
  let handler: ((exitCode: number | null) => void) | null = null;
  const collect = (chunk: Buffer): void => {
    output = (output + chunk.toString('utf8')).slice(-MAX_OUTPUT_CHARACTERS);
  };
  child.stdout?.on('data', collect);
  child.stderr?.on('data', collect);
  child.once('error', (cause: Error): void => {
    output += `\ncould not start '${executable}': ${cause.message}`;
    exited = true;
  });
  child.once('exit', (exitCode: number | null): void => {
    exited = true;
    if (!stopping) handler?.(exitCode);
  });
  return {
    hasExited: (): boolean => exited,
    recentOutput: (): string => output.trim(),
    stop: (): void => {
      stopping = true;
      if (!exited) child.kill();
    },
    onUnexpectedExit: (next): void => {
      handler = next;
    },
  };
}
