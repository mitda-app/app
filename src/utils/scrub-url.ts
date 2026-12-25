/** Share, vote and invite links carry tokens that open a plan: an error report keeps the route, never the token. */
// The routes whose last segment opens something (src/app: /v/[token], /invite/[token], /claim/[code] …), however short.
const TOKEN_ROUTE = /\/(a|c|g|l|s|v|share|invite|claim|giveaway)\/[^/]+/g;
export const scrubUrl = (url: string) =>
  url
    .replace(/[?#].*$/, '')
    .replace(TOKEN_ROUTE, '/$1/:id')
    .replace(/\/[A-Za-z0-9_-]{16,}/g, '/:id');
