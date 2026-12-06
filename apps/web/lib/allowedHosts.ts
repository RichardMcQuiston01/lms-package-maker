/**
 * Reads LMS_ALLOWED_HOSTS: a comma-separated list of `host:port` values the
 * app answers to. Empty or unset means no restriction (the normal web app
 * behind its own proxy). The desktop app sets it to its own address so a web
 * page cannot reach the local server by pointing its own name at 127.0.0.1
 * ("DNS rebinding").
 */
export function parseAllowedHosts(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((entry: string): string => entry.trim().toLowerCase())
    .filter((entry: string): boolean => entry !== '');
}

/** Whether a request's `Host` header may be served. No list means every host. */
export function isAllowedHost(
  hostHeader: string | null,
  allowedHosts: readonly string[]
): boolean {
  if (allowedHosts.length === 0) return true;
  if (hostHeader === null) return false;
  return allowedHosts.includes(hostHeader.trim().toLowerCase());
}
