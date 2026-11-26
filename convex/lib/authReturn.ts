/**
 * Where /auth/app (convex/http.ts) sends the sign-in code: the app's own scheme, or the `to` the app asked for.
 * `exp://` (Expo Go) only in development: in production any Expo project could catch the code there.
 */
export function appReturnUrl(search: URLSearchParams, dev: boolean): string {
  const to = search.get('to') ?? '';
  const base = to.startsWith('mitda://') || (dev && to.startsWith('exp://')) ? to : 'mitda://auth/app';
  const rest = new URLSearchParams(search);
  rest.delete('to');
  return `${base}${base.includes('?') ? '&' : '?'}${rest}`;
}
