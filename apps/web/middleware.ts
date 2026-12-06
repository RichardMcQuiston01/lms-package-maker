import { NextResponse, type NextRequest } from 'next/server';
import { isAllowedHost, parseAllowedHosts } from './lib/allowedHosts';

/** Refuses requests for a host the app was not told to answer to (see LMS_ALLOWED_HOSTS). */
export function middleware(request: NextRequest): NextResponse {
  const allowedHosts: string[] = parseAllowedHosts(
    process.env['LMS_ALLOWED_HOSTS']
  );
  if (isAllowedHost(request.headers.get('host'), allowedHosts)) {
    return NextResponse.next();
  }
  return new NextResponse(
    `This server only answers to ${allowedHosts.join(', ')}; the request was for '${request.headers.get('host') ?? 'no host'}'.`,
    { status: 403, headers: { 'content-type': 'text/plain; charset=utf-8' } }
  );
}
