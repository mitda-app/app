// What the proxy's question about the database dashboard says (convex/database.ts, docs/tech/SECURITY.md "The database
// dashboard"). Pure: runs under node:test.
import { isToken } from './token.ts';

export const LINK_MS = 60_000;
export const SESSION_MS = 60 * 60_000;
/** `__Host-`: the browser takes it only over https and never shares it with another subdomain. */
export const COOKIE = '__Host-mitda-db';

/** The one-time link's token (`/?open=…`) and the browser's session, each only when it has a token's shape. */
export function asked(headers: Headers) {
  const [path, search = ''] = (headers.get('x-forwarded-uri') ?? '').split('?');
  const link = path === '/' ? (new URLSearchParams(search).get('open') ?? '') : '';
  const session = (headers.get('cookie') ?? '').split(';').map((c) => c.trim()).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) ?? '';
  return { link: isToken(link) ? link : null, session: isToken(session) ? session : null };
}

/** Lax, not Strict: the redirect right after the link still counts as coming from another site. */
export const sessionCookie = (token: string) => `${COOKIE}=${token}; Path=/; Max-Age=${SESSION_MS / 1000}; Secure; HttpOnly; SameSite=Lax`;
