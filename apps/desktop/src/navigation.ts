/** Whether `target` is a page of the app itself, at the given origin. */
export function isAppUrl(target: string, appOrigin: string): boolean {
  try {
    return new URL(target).origin === new URL(appOrigin).origin;
  } catch {
    return false;
  }
}

/**
 * Whether a link may be handed to the operating system's browser. Only web
 * addresses: `file:`, `javascript:` and custom protocols could run something
 * on the computer, so they are never opened.
 */
export function isOpenableExternally(target: string): boolean {
  try {
    const { protocol } = new URL(target);
    return protocol === 'https:' || protocol === 'http:';
  } catch {
    return false;
  }
}
